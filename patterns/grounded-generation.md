# Pattern: grounded generation → AI review → publish

The content fleet never publishes a raw model completion. Every article goes
through **three gates**: generate *with web-search grounding* (so claims are tied to
real sources), then a separate **AI review pass** fact-checks and quality-checks the
draft, and only a passing draft is published — a failing one is parked as a draft for
a human. Citations are extracted from the grounding metadata and rendered as a
sources block on the page.

Two implementation notes that mattered in production:

1. **Grounding is called over REST, not the SDK.** At the time, the official SDK
   didn't expose the v1beta `google_search` tool cleanly, so the call hits the REST
   endpoint directly. This also makes the grounding metadata (the actual sources and
   the queries the model ran) available to render.
2. **Defensive parsing.** The response mixes camelCase and snake_case across fields,
   wraps text in code fences, and injects inline citation markers like `[1]`,`[2,3]`
   that break downstream JSON parsing. All of that is stripped. Rate-limit (429 /
   `RESOURCE_EXHAUSTED`) responses retry with linear backoff.

Below is the real grounding module (API key via env; model id passed in from the
central models config, never hardcoded).

```js
/**
 * Gemini with Google Search grounding (REST, not SDK).
 * Returns the generated text AND the citation sources so callers can render them.
 */
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/models";
const MAX_RETRIES = 3;

function sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }

export async function generateWithGrounding({ prompt, model = "gemini-pro-latest", temperature = 0.7 }) {
  const url = `${ENDPOINT}/${model}:generateContent?key=${GEMINI_API_KEY}`;
  const body = {
    contents: [{ role: "user", parts: [{ text: prompt }] }],
    tools: [{ google_search: {} }],
    generationConfig: { temperature, maxOutputTokens: 16384 },
  };

  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      const isRateLimit = res.status === 429 || /RESOURCE_EXHAUSTED/i.test(errText);
      if (attempt < MAX_RETRIES && isRateLimit) {
        await sleep(attempt * 15000);
        continue;
      }
      throw new Error(`Gemini grounded call failed ${res.status}: ${errText.substring(0, 300)}`);
    }

    const data = await res.json();
    const candidate = data.candidates?.[0];
    const rawText = (candidate?.content?.parts || [])
      .map((p) => p.text || "")
      .join("")
      .replace(/^```html\s*/i, "").replace(/^```\s*/i, "").replace(/\s*```$/i, "")
      .trim();

    // Grounding metadata uses both camelCase (v1beta JSON) and sometimes snake_case.
    const grounding = candidate?.groundingMetadata || candidate?.grounding_metadata || {};
    const chunks = grounding.groundingChunks || grounding.grounding_chunks || [];
    const sources = chunks
      .filter((c) => c.web?.uri)
      .map((c) => ({ title: c.web.title || c.web.uri, uri: c.web.uri }))
      .reduce((acc, s) => (acc.find((x) => x.uri === s.uri) ? acc : [...acc, s]), []);

    // Strip inline citation markers ([1], [2,3]) — they break JSON parsing downstream.
    const text = rawText.replace(/\s*\[\d+(?:[,\s]*\d+)*\]/g, "");
    return { text, sources, queries: grounding.webSearchQueries || [] };
  }
  throw new Error("Grounded generation exhausted retries");
}
```

The published page then gets a deduped, external-only sources list appended (the
model often cites the site's own pages — those are filtered out), and a separate
review agent decides `publish` vs `draft`. The grounding sources are what make that
review pass meaningful: the reviewer can check claims against the same evidence the
generator used.
