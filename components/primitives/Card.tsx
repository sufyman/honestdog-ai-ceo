import type { ReactNode } from "react";

const PAD = { sm: "p-4", md: "p-6", lg: "p-8" } as const;

export function Card({
  children,
  className = "",
  padding = "md",
  hover = false,
}: {
  children: ReactNode;
  className?: string;
  padding?: keyof typeof PAD;
  hover?: boolean;
}) {
  return (
    <div className={`panel ${PAD[padding]} ${hover ? "panel-hover" : ""} ${className}`}>{children}</div>
  );
}

export function PageHeader({
  eyebrow,
  title,
  subtitle,
  right,
}: {
  eyebrow: string;
  title: string;
  subtitle?: string;
  right?: ReactNode;
}) {
  return (
    <header className="mb-7 flex flex-wrap items-end justify-between gap-4">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-ink sm:text-3xl">{title}</h1>
        {subtitle && <p className="mt-1.5 max-w-2xl text-sm text-ink-soft">{subtitle}</p>}
      </div>
      {right}
    </header>
  );
}
