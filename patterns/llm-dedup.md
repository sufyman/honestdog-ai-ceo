# Pattern: LLM as a tie-breaker for fuzzy record matching

A scraping pipeline ingests listings (puppies, litters) from breeders' own websites
and from a third-party marketplace, and has to decide: *is this newly scraped
listing the same physical animal as one we already have?* Most cases are decided by
a deterministic key (`{source}#{sourceId}`) or simple fuzzy matching. The expensive
ambiguity is the middle: name drift (`"Frida"` ↔ `"Frida vom römischen Reich"`),
truncation, typos, an imprecisely recorded gender.

Rather than overfit a fuzzy heuristic, a cheap LLM (a flash-lite tier, temperature 0,
**thinking disabled**, JSON response mode) acts as the tie-breaker — but only on the
ambiguous remainder, and with three safety properties:

1. **Bounded cost.** One call per *ambiguous* candidate, against a shortlist of at
   most 25 existing rows. Deterministic matching handles the easy bulk; the LLM only
   sees what it has to.
2. **Domain rules in the prompt.** "Gender mismatch does NOT disqualify (breeders
   record it imprecisely); name drift is common, accept it; **breed mismatch IS
   disqualifying**; birth date within ±30 days is acceptable." These are the rules a
   human matcher would use, made explicit.
3. **Hallucinated-ID rejection.** The model returns a `matchId`; the code then
   verifies that id is actually in the shortlist it was given. If the model invents
   an id, the match is discarded and the listing is treated as new. The LLM can
   *suggest* a match; it can never *fabricate* one.

The real module:

```js
const GEMINI_MODEL = 'gemini-flash-lite-latest';
const GEMINI_ENDPOINT = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;

export async function matchCandidateLLM(kind, candidate, existingRows) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return { matchId: null, reason: 'no-api-key' };
  if (!Array.isArray(existingRows) || existingRows.length === 0)
    return { matchId: null, reason: 'no-existing' };

  const idField = kind === 'Dog' ? 'dogId' : 'litterId';
  const shortlist = existingRows.slice(0, 25);          // keep the prompt small
  const candStr = summarizeCandidate(candidate);
  const rows = shortlist.map((r) => summarizeForPrompt(r, idField)).join('\n');

  const prompt = [
    `Decide whether this ${kind === 'Dog' ? 'puppy/parent dog' : 'litter'} listing matches any existing row.`,
    '', 'CANDIDATE:', candStr, '', 'EXISTING ROWS:', rows, '',
    'Rules:',
    '- "Match" means they represent the SAME physical dog/litter.',
    '- Gender mismatch does NOT disqualify; breeders often record it imprecisely.',
    '- Name drift is common ("Frida" ↔ "Frida vom römischen Reich"). Accept these.',
    '- Breed mismatch IS disqualifying.',
    '- Birth date within ±30 days is acceptable.',
    '- If no row is the same listing, return NEW.',
    '',
    'Respond with ONE compact JSON object, no prose:',
    '{"matchId": <existing id or null>, "reason": "<one short sentence>"}',
  ].join('\n');

  try {
    const res = await fetch(`${GEMINI_ENDPOINT}?key=${apiKey}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0,
          maxOutputTokens: 1024,
          responseMimeType: 'application/json',
          thinkingConfig: { thinkingBudget: 0 },
        },
      }),
      signal: AbortSignal.timeout(Number(process.env.LLM_MATCH_TIMEOUT_MS || 30000)),
    });
    if (!res.ok) return { matchId: null, reason: `http-${res.status}` };

    const data = await res.json();
    const text = (data.candidates?.[0]?.content?.parts?.[0]?.text || '').trim();
    if (!text) return { matchId: null, reason: 'empty' };

    let parsed;
    try { parsed = JSON.parse(text); }
    catch { return { matchId: null, reason: `unparseable: ${text.slice(0, 80)}` }; }

    const id = parsed.matchId;
    if (id == null) return { matchId: null, reason: parsed.reason || 'NEW' };
    // Sanity: the returned id MUST be one from the shortlist — reject hallucinations.
    if (!shortlist.some((r) => r[idField] === id))
      return { matchId: null, reason: `hallucinated id ${id}` };

    return { matchId: id, reason: parsed.reason || 'match' };
  } catch (err) {
    return { matchId: null, reason: err.message };
  }
}
```

The takeaway for an Applied-AI reviewer: the LLM is used exactly where it's strongest
(fuzzy human-like judgment on a small, well-framed decision) and fenced off everywhere
it's dangerous (cost, scope, and the ability to invent an answer). The function always
returns a structured `{matchId, reason}` — every outcome, including each failure mode,
is logged, so the pipeline is debuggable in production.
