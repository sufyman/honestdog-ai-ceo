import { makeStubSource } from "./stub";

/**
 * Phase 3 (hosted): shallow-clone / fetch the `ai-ceo-heartbeat` branch the
 * heartbeat already pushes fresh metrics + reports to, and read the same files
 * the filesystem source reads. No new infra — it reuses the autonomous channel.
 */
export const gitSource = makeStubSource("git");
