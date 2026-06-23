"use client";

import { useEffect, useRef, useState } from "react";

interface AgentInfo {
  id: string;
  role: string;
}
interface ToolChip {
  name: string;
  detail: string;
}
interface Msg {
  role: "user" | "assistant";
  content: string;
  tools?: ToolChip[];
  streaming?: boolean;
  error?: boolean;
}

const QUICK_PROMPTS = [
  "What's the single most important thing to focus on this week?",
  "What's flagged right now, and why?",
  "Summarise the funnel and where we lose people.",
  "What shipped recently and did it move the needle?",
];

export function ChatPanel({ agents, authConfigured }: { agents: AgentInfo[]; authConfigured: boolean }) {
  const [agent, setAgent] = useState<string>(agents[0]?.id ?? "ceo");
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages]);

  const activeRole = agents.find((a) => a.id === agent)?.role ?? agent.toUpperCase();

  function switchAgent(id: string) {
    if (id === agent || busy) return;
    setAgent(id);
    setMessages([]);
  }

  async function send(text: string) {
    const content = text.trim();
    if (!content || busy) return;
    setInput("");
    setBusy(true);

    const history = [...messages.filter((m) => !m.error), { role: "user" as const, content }];
    setMessages((m) => [
      ...m,
      { role: "user", content },
      { role: "assistant", content: "", tools: [], streaming: true },
    ]);

    const update = (fn: (last: Msg) => Msg) =>
      setMessages((m) => {
        const copy = [...m];
        copy[copy.length - 1] = fn(copy[copy.length - 1]);
        return copy;
      });

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ agent, messages: history.map((m) => ({ role: m.role, content: m.content })) }),
      });
      if (!res.ok || !res.body) throw new Error(`HTTP ${res.status}`);

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buf = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        let idx;
        while ((idx = buf.indexOf("\n\n")) !== -1) {
          const line = buf.slice(0, idx).split("\n").find((l) => l.startsWith("data: "));
          buf = buf.slice(idx + 2);
          if (!line) continue;
          const ev = JSON.parse(line.slice(6));
          if (ev.type === "text") update((l) => ({ ...l, content: l.content + ev.value }));
          else if (ev.type === "tool")
            update((l) => ({ ...l, tools: [...(l.tools ?? []), { name: ev.name, detail: ev.detail }] }));
          else if (ev.type === "error")
            update((l) => ({ ...l, content: l.content || `⚠ ${ev.message}`, error: true, streaming: false }));
        }
      }
      update((l) => ({ ...l, streaming: false }));
    } catch (e) {
      update((l) => ({
        ...l,
        content: l.content || `⚠ ${e instanceof Error ? e.message : "request failed"}`,
        error: true,
        streaming: false,
      }));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex h-[calc(100vh-13rem)] min-h-[28rem] flex-col">
      {/* agent selector */}
      <div className="mb-4 flex flex-wrap gap-2">
        {agents.map((a) => (
          <button
            key={a.id}
            onClick={() => switchAgent(a.id)}
            className={`rounded-2xl border px-3.5 py-2 text-sm transition-colors ${
              a.id === agent
                ? "border-brand bg-brand/15 text-ink"
                : "border-hairline bg-panel text-ink-soft hover:border-brand/50 hover:text-ink"
            }`}
          >
            <span className="font-semibold">{a.id.toUpperCase()}</span>
            <span className="ml-2 hidden text-xs text-ink-faint sm:inline">{a.role}</span>
          </button>
        ))}
      </div>

      {!authConfigured && (
        <div className="mb-4 rounded-2xl border border-warn/30 bg-warn/10 px-4 py-2.5 text-sm text-warn">
          No <span className="font-mono">ANTHROPIC_API_KEY</span> detected. Chat will try your local Claude
          login; set a key in <span className="font-mono">.env.local</span> if it errors.
        </div>
      )}

      {/* messages */}
      <div ref={scrollRef} className="panel flex-1 space-y-4 overflow-y-auto p-5">
        {messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <p className="text-sm text-ink-soft">
              Talk to the <span className="font-semibold text-ink">{activeRole}</span>. It reads the live data to
              answer.
            </p>
            <div className="mt-5 grid max-w-lg gap-2">
              {QUICK_PROMPTS.map((p) => (
                <button
                  key={p}
                  onClick={() => send(p)}
                  className="rounded-2xl border border-hairline bg-panel-2/50 px-4 py-2.5 text-left text-sm text-ink-soft transition-colors hover:border-brand/50 hover:text-ink"
                >
                  {p}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((m, i) => <Bubble key={i} msg={m} role={activeRole} />)
        )}
      </div>

      {/* input */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          send(input);
        }}
        className="mt-4 flex gap-2"
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={`Ask the ${agent.toUpperCase()}…`}
          disabled={busy}
          className="flex-1 rounded-2xl border border-hairline bg-panel px-4 py-3 text-sm text-ink placeholder:text-ink-faint focus:border-brand focus:outline-none disabled:opacity-60"
        />
        <button
          type="submit"
          disabled={busy || !input.trim()}
          className="rounded-2xl bg-brand px-5 py-3 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
        >
          {busy ? "…" : "Send"}
        </button>
      </form>
    </div>
  );
}

function Bubble({ msg, role }: { msg: Msg; role: string }) {
  const isUser = msg.role === "user";
  return (
    <div className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
      <div className={`max-w-[85%] ${isUser ? "" : "w-full"}`}>
        {!isUser && <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-brand-bright">{role}</p>}
        {!isUser && msg.tools && msg.tools.length > 0 && (
          <div className="mb-2 flex flex-wrap gap-1.5">
            {msg.tools.map((t, i) => (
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
        <div
          className={`whitespace-pre-wrap rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
            isUser
              ? "bg-brand text-white"
              : msg.error
                ? "border border-fail/30 bg-fail/10 text-fail"
                : "border border-hairline bg-panel-2/60 text-ink"
          }`}
        >
          {msg.content || (msg.streaming ? <span className="text-ink-faint">thinking…</span> : "")}
          {msg.streaming && msg.content && <span className="ml-0.5 inline-block animate-pulse">▌</span>}
        </div>
      </div>
    </div>
  );
}
