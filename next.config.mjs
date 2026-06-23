/** @type {import('next').NextConfig} */
const nextConfig = {
  // This app reads the ai-ceo plain files from the repo and runs the Claude Agent
  // SDK — both are server-only. Keep the SDK out of the client bundle and let the
  // Node runtime own it (it is not edge-compatible).
  serverExternalPackages: ["@anthropic-ai/claude-agent-sdk", "puppeteer"],
  // Standalone output keeps a future container deploy light (mirrors the heartbeat
  // app's self-contained pattern). It does NOT run `next build` in CI — the build
  // ban stands; this only affects an explicit deploy step later.
  output: "standalone",
  eslint: {
    // Lint is run explicitly via `npm run lint`; don't let it gate `next dev`.
    ignoreDuringBuilds: true,
  },
};

export default nextConfig;
