import type { ReactNode } from "react";

/** Minimal, dependency-free markdown render — enough for board reports + decisions. */
function inline(text: string): ReactNode {
  return text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).map((p, i) => {
    if (p.startsWith("**") && p.endsWith("**"))
      return (
        <strong key={i} className="font-semibold text-ink">
          {p.slice(2, -2)}
        </strong>
      );
    if (p.startsWith("`") && p.endsWith("`"))
      return (
        <code key={i} className="rounded bg-panel-2 px-1 font-mono text-[0.85em] text-brand-bright">
          {p.slice(1, -1)}
        </code>
      );
    return p;
  });
}

export function Markdown({ children }: { children: string }) {
  const lines = children.split("\n");
  const blocks: ReactNode[] = [];
  let list: string[] = [];

  const flush = (key: string) => {
    if (!list.length) return;
    const items = list;
    list = [];
    blocks.push(
      <ul key={key} className="my-2 space-y-1.5">
        {items.map((li, i) => (
          <li key={i} className="flex gap-2 text-sm text-ink-soft">
            <span className="mt-0.5 text-brand-bright">•</span>
            <span>{inline(li)}</span>
          </li>
        ))}
      </ul>,
    );
  };

  lines.forEach((raw, i) => {
    const line = raw.trimEnd();
    if (line.startsWith("## ")) {
      flush(`l${i}`);
      blocks.push(
        <h2 key={i} className="mb-2 mt-6 text-lg font-semibold text-ink">
          {inline(line.slice(3))}
        </h2>,
      );
    } else if (line.startsWith("### ")) {
      flush(`l${i}`);
      blocks.push(
        <h3 key={i} className="mb-1.5 mt-4 text-sm font-semibold uppercase tracking-wide text-brand-bright">
          {inline(line.slice(4))}
        </h3>,
      );
    } else if (line.startsWith("# ")) {
      flush(`l${i}`);
      blocks.push(
        <h1 key={i} className="mb-2 text-xl font-semibold text-ink">
          {inline(line.slice(2))}
        </h1>,
      );
    } else if (/^[-*] /.test(line)) {
      list.push(line.slice(2));
    } else if (line === "") {
      flush(`l${i}`);
    } else {
      flush(`l${i}`);
      blocks.push(
        <p key={i} className="my-1.5 text-sm leading-relaxed text-ink-soft">
          {inline(line)}
        </p>,
      );
    }
  });
  flush("end");
  return <div>{blocks}</div>;
}
