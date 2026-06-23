"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const ITEMS = [
  { href: "/", label: "Boardroom", icon: "M3 12l9-9 9 9M5 10v10h5v-6h4v6h5V10" },
  { href: "/org", label: "Org", icon: "M12 4a2 2 0 110 4 2 2 0 010-4zM6 16a2 2 0 110 4 2 2 0 010-4zm12 0a2 2 0 110 4 2 2 0 010-4zM12 8v4m0 0H6v4m6-4h6v4" },
  { href: "/chat", label: "Chat", icon: "M21 11.5a8.38 8.38 0 01-.9 3.8 8.5 8.5 0 01-7.6 4.7 8.38 8.38 0 01-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 01-.9-3.8 8.5 8.5 0 014.7-7.6 8.38 8.38 0 013.8-.9h.5a8.48 8.48 0 018 8v.5z" },
  { href: "/roundtable", label: "Roundtable", icon: "M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2M9 7a4 4 0 100 8 4 4 0 000-8zm14 14v-2a4 4 0 00-3-3.87M16 3.13a4 4 0 010 7.75" },
  { href: "/systems", label: "Systems", icon: "M4 5h16M4 12h16M4 19h16M7 5v0M7 12v0M7 19v0" },
  { href: "/activity", label: "Activity", icon: "M3 12h4l3 8 4-16 3 8h4" },
  { href: "/flags", label: "Flags", icon: "M5 21V4m0 0l9 2-2 5 5 1-1 4-11-2" },
  { href: "/report", label: "Report", icon: "M9 12h6M9 16h6M9 8h2M7 3h7l5 5v11a2 2 0 01-2 2H7a2 2 0 01-2-2V5a2 2 0 012-2z" },
];

export default function Nav() {
  const pathname = usePathname();
  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

  return (
    <nav className="flex flex-col gap-1 px-3">
      {ITEMS.map((item) => {
        const active = isActive(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            className={`group flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm font-medium transition-colors ${
              active
                ? "bg-brand/15 text-ink"
                : "text-ink-soft hover:bg-panel-2 hover:text-ink"
            }`}
          >
            <svg
              className={`h-5 w-5 shrink-0 ${active ? "text-brand-bright" : "text-ink-faint group-hover:text-ink-soft"}`}
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={1.8}
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d={item.icon} />
            </svg>
            {item.label}
            {active && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-brand-bright" />}
          </Link>
        );
      })}
    </nav>
  );
}
