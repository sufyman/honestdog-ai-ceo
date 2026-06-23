import type { DataSource } from "./types";

/**
 * A not-yet-implemented data source. Phase 1 ships only the filesystem reader;
 * `git` (read the ai-ceo-heartbeat branch) and `s3` (read published JSON) are
 * the hosted paths, wired in Phase 3. Each method fails loudly with the reason.
 */
export function makeStubSource(name: string): DataSource {
  const fail = async (): Promise<never> => {
    throw new Error(
      `DATA_SOURCE="${name}" is a Phase-3 stub. Use DATA_SOURCE=filesystem for the local demo.`,
    );
  };
  return {
    getMetrics: fail,
    getMetricsHistory: fail,
    getSystemsHealth: fail,
    getSystemsHistory: fail,
    getOrg: fail,
    getReports: fail,
    getDecisions: fail,
    getExperiments: fail,
    getActivity: fail,
    getFlags: fail,
  };
}
