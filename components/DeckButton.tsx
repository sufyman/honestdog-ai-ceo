"use client";

import { useState } from "react";

type State = "idle" | "loading" | "done" | "error";

export function DeckButton() {
  const [state, setState] = useState<State>("idle");
  const [info, setInfo] = useState<string>("");

  async function generate() {
    setState("loading");
    setInfo("");
    try {
      const res = await fetch("/api/deck", { method: "POST" });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || "generation failed");
      setState("done");
      setInfo(data.narrativeSource === "claude" ? "Claude-written" : "auto-summary");
      if (data.html) window.open(data.html, "_blank");
    } catch (e) {
      setState("error");
      setInfo(e instanceof Error ? e.message : "failed");
    }
  }

  const label =
    state === "loading"
      ? "Synthesizing…"
      : state === "done"
        ? `Deck ready · ${info}`
        : state === "error"
          ? "Retry deck"
          : "Generate board deck";

  return (
    <button
      onClick={generate}
      disabled={state === "loading"}
      className="inline-flex items-center gap-2 rounded-2xl bg-brand px-4 py-2 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-60"
    >
      <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 4h16v12H4zM4 20h16M9 8h6M9 12h4" />
      </svg>
      {label}
    </button>
  );
}
