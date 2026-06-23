// pm2 process config for running Mission Control 24/7 on the always-on host.
//
//   npm install -g pm2
//   cd ai-ceo/dashboard && pm2 start ecosystem.config.cjs
//   pm2 save && pm2 startup     # survive reboots (run the printed command once)
//
// IMPORTANT: start pm2 as the user that is LOGGED INTO Claude Code on this machine —
// the Agent SDK reads that user's ~/.claude credentials to use your subscription.
// Do not run it as root or a service account without ~/.claude.
module.exports = {
  apps: [
    {
      name: "ai-ceo-dashboard",
      // bind on all interfaces so it's reachable over the LAN / tailnet
      script: "node_modules/.bin/next",
      args: "dev -H 0.0.0.0 -p 4100",
      cwd: __dirname,
      autorestart: true,
      max_restarts: 20,
      // dev mode is memory-light for this small app; restart if it ever balloons
      max_memory_restart: "1G",
      env: {
        NODE_ENV: "development",
        // Keep using the local Claude subscription (no metered billing).
        AI_CEO_PROVIDER: "claude",
        // AI_CEO_ACCESS_TOKEN + AI_CEO_MODEL etc. come from .env.local — do NOT put
        // secrets here (this file is committed).
      },
    },
  ],
};
