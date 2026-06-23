import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { configPath, dataPath, workspaceRoot } from "./workspace";

export interface ThemeConfig {
  brand: string; // primary accent hex
  brandBright: string; // lifted accent for emphasis on dark
  brandDeep: string;
}

export interface AppConfig {
  company: string;
  website?: string;
  github?: string; // "owner/repo"
  northStar: string;
  /** "claude" | "gemini" | "openai" — overridden by AI_CEO_PROVIDER env if set */
  provider?: string;
  theme: ThemeConfig;
  /** enabled connector ids, e.g. ["github","website","gsc"] */
  connectors?: string[];
}

const DEFAULT_THEME: ThemeConfig = {
  brand: "#4469d7",
  brandBright: "#6d8cf0",
  brandDeep: "#223a9a",
};

function readJsonSafe(p: string): Record<string, unknown> | null {
  try {
    return JSON.parse(readFileSync(p, "utf8"));
  } catch {
    return null;
  }
}

/** Company name + north-star fall back to org.json when no config.json is present. */
function deriveFromOrg(): { company?: string; northStar?: string } {
  try {
    const org = JSON.parse(readFileSync(dataPath("state", "org.json"), "utf8"));
    return { company: org.company, northStar: org.northStar };
  } catch {
    return {};
  }
}

/** "owner/repo" from the workspace's git origin, when not set in config. */
function deriveGithub(): string | undefined {
  try {
    const url = execFileSync("git", ["-C", workspaceRoot(), "remote", "get-url", "origin"], {
      encoding: "utf8",
      timeout: 4000,
    }).trim();
    return url.match(/github\.com[:/]+([^/]+\/[^/.]+?)(?:\.git)?$/)?.[1];
  } catch {
    return undefined;
  }
}

let cached: AppConfig | null = null;

/** The active workspace's config — explicit config.json merged over derived defaults. */
export function loadConfig(): AppConfig {
  if (cached) return cached;
  const file = readJsonSafe(configPath()) ?? {};
  const org = deriveFromOrg();
  cached = {
    company: (file.company as string) ?? org.company ?? "Your Company",
    website: file.website as string | undefined,
    github: (file.github as string) ?? deriveGithub(),
    northStar: (file.northStar as string) ?? org.northStar ?? "Primary business metric",
    provider: (file.provider as string) ?? undefined,
    theme: { ...DEFAULT_THEME, ...((file.theme as Partial<ThemeConfig>) ?? {}) },
    connectors: (file.connectors as string[]) ?? undefined,
  };
  return cached;
}
