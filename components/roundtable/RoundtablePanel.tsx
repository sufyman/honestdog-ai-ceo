"use client";

import { useEffect, useRef, useState } from "react";

interface ToolChip {
  name: string;
  detail: string;
}
interface Speaker {
  agent: string;
  role: string;
  text: string;
  tools: ToolChip[];
}

const QUICK_ISSUES = [
  "Our shelter and VDH scrapers are failing — what should we do about supply?",
  "How do we grow Conversations by 25% in the next 30 days?",
  "Should we roll the defer-signup experiment out to 100%?",
];

export function RoundtablePanel({ provider }: { provider: string }) {
  const [issue, setIssue] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [speakers, setSpeakers] = useState<Speaker[]>([]);
  const [saved, setSaved] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [speakers, status]);

  const ceo = speakers.find((s) => s.agent === "ceo");
  const synthesis = ceo?.text.trim() ?? "";

  async function convene(text: string) {
    const value = text.trim();
    if (!value || busy) return;
    setBusy(true);
    setStatus("");
    setSpeakers([]);
    setSaved(null);
    setError(null);

    try {
      const res = await fetch("/api/roundtable", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ issue: value }),
      });
      if (!res.ok || !res.body) throw new Error(`HTTP ${res.status}`);

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buf = "";
      for (;;) {
        const { done, value: chunk } = await reader.read();
        if (done) break;
        buf += decoder.decode(chunk, { stream: true });
        let idx;
        while ((idx = buf.indexOf("\n\n")) !== -1) {
          const line = buf.slice(0, idx).split("\n").find((l) => l.startsWith("data: "));
          buf = buf.slice(idx + 2);
          if (!line) continue;
          const ev = JSON.parse(line.slice(6));
          handle(ev);
        }
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "request failed");
    } finally {
      setBusy(false);
      setStatus("");
    }
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  function handle(ev: any) {
    if (ev.type === "status") setStatus(ev.value);
    else if (ev.type === "speaker")
      setSpeakers((s) => [...s, { agent: ev.agent, role: ev.role, text: "", tools: [] }]);
    else if (ev.type === "text")
      setSpeakers((s) => {
        const copy = [...s];
        for (let i = copy.length - 1; i >= 0; i--)
          if (copy[i].agent === ev.agent) {
            copy[i] = { ...copy[i], text: copy[i].text + ev.value };
            break;
          }
        return copy;
      });
    else if (ev.type === "tool")
      setSpeakers((s) => {
        const copy = [...s];
        for (let i = copy.length - 1; i >= 0; i--)
          if (copy[i].agent === ev.agent) {
            copy[i] = { ...copy[i], tools: [...copy[i].tools, { name: ev.name, detail: ev.detail }] };
            break;
          }
        return copy;
      });
    else if (ev.type === "error") setError(ev.message);
  }

  async function saveDecision() {
    if (!synthesis) return;
    const res = await fetch("/api/decision", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ issue, synthesis }),
    });
    const data = await res.json();
    setSaved(data.ok ? `Saved to the decision log (${data.date}). It now shows on the Activity feed.` : `Save failed: ${data.error}`);
  }

  return (
    <div>
      {/* prompt */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          convene(issue);
        }}
        className="flex flex-col gap-3"
      >
        <textarea
          value={issue}
          onChange={(e) => setIssue(e.target.value)}
          placeholder="Pose an issue for the C-suite to work through…"
          rows={2}
          disabled={busy}
          className="w-full resize-none rounded-2xl border border-hairline bg-panel px-4 py-3 text-sm text-ink placeholder:text-ink-faint focus:border-brand focus:outline-none disabled:opacity-60"
        />
        <div className="flex items-center justify-between gap-3">
          <span className="text-xs text-ink-faint">
            Engine: <span className="text-ink-soft">{provider}</span>
          </span>
          <button
            type="submit"
            disabled={busy || !issue.trim()}
            className="rounded-2xl bg-brand px-5 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            {busy ? "In session…" : "Convene the roundtable"}
          </button>
        </div>
      </form>

      {speakers.length === 0 && !busy && (
        <div className="mt-5 grid gap-2">
          {QUICK_ISSUES.map((q) => (
            <button
              key={q}
              onClick={() => {
                setIssue(q);
                convene(q);
              }}
              className="rounded-2xl border border-hairline bg-panel-2/50 px-4 py-2.5 text-left text-sm text-ink-soft transition-colors hover:border-brand/50 hover:text-ink"
            >
              {q}
            </button>
          ))}
        </div>
      )}

      {/* discussion */}
      <div className="mt-6 space-y-4">
        {speakers.map((s, i) => (
          <SpeakerCard key={i} speaker={s} isCeo={s.agent === "ceo"} streaming={busy && i === speakers.length - 1} />
        ))}

        {status && (
          <p className="flex items-center gap-2 text-sm text-ink-faint">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-brand-bright" />
            {status}
          </p>
        )}
        {error && (
          <div className="rounded-2xl border border-fail/30 bg-fail/10 px-4 py-2.5 text-sm text-fail">⚠ {error}</div>
        )}
        <div ref={endRef} />
      </div>

      {/* save */}
      {synthesis && !busy && (
        <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-hairline pt-5">
          <button
            onClick={saveDecision}
            disabled={!!saved}
            className="rounded-2xl border border-brand bg-brand/10 px-4 py-2 text-sm font-semibold text-brand-bright transition-colors hover:bg-brand/20 disabled:opacity-60"
          >
            Save decision to the log
          </button>
          {saved && <span className="text-sm text-ok">{saved}</span>}
        </div>
      )}
    </div>
  );
}

function SpeakerCard({ speaker, isCeo, streaming }: { speaker: Speaker; isCeo: boolean; streaming: boolean }) {
  return (
    <div
      className={`rounded-3xl border p-5 ${
        isCeo ? "border-brand/40 bg-brand/8" : "border-hairline bg-panel"
      }`}
    >
      <div className="flex items-center gap-3">
        <div
          className={`flex h-9 w-9 items-center justify-center rounded-full text-[11px] font-bold ${
            isCeo ? "bg-brand text-white" : "bg-panel-2 text-brand-bright"
          }`}
        >
          {speaker.agent.toUpperCase()}
        </div>
        <div>
          <p className="text-sm font-semibold text-ink">{speaker.role}</p>
          {isCeo && <p className="text-[11px] uppercase tracking-wide text-brand-bright">Synthesis · the decision</p>}
        </div>
      </div>

      {speaker.tools.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {speaker.tools.map((t, i) => (
            <span
              key={i}
              className="inline-flex items-center gap-1.5 rounded-pill border border-hairline bg-panel-2 px-2.5 py-1 text-[11px] text-ink-faint"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-brand-bright" />
              {t.name}
              {t.detail ? <span className="font-mono opacity-70">{t.detail}</span> : null}
            </span>
          ))}
        </div>
      )}

      <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-ink">
        {speaker.text || <span className="text-ink-faint">thinking…</span>}
        {streaming && speaker.text && <span className="ml-0.5 inline-block animate-pulse">▌</span>}
      </p>
    </div>
  );
}
