# Hosting Mission Control 24/7 (on your always-on machine)

Run the dashboard on the always-on computer that is **logged into Claude Code**, so the
C-suite chat + roundtable use your **Claude subscription** (best quality, no metered
billing), and reach it from your laptop over a private network.

```
  laptop ──(Tailscale, encrypted)──▶  always-on host  ──▶  Claude subscription (~/.claude)
                                      next dev :4100        Gemini not needed
```

> Why this beats a cloud deploy: the cloud has no local Claude login, so it would force
> either a metered API key or Gemini. The always-on host already has the subscription —
> use it.

---

## Quickstart — macOS host + Tailscale

Run on the always-on Mac that's logged into Claude Code (Terminal):

```bash
# 0. keep the Mac awake 24/7 (or System Settings → Battery → never sleep)
sudo pmset -a sleep 0 disablesleep 1

# 1. code + deps
git checkout main && git pull
cd ai-ceo/dashboard && npm install

# 2. config — provider=claude is already in the example; add an access token
cp .env.local.example .env.local
printf 'AI_CEO_ACCESS_TOKEN=%s\n' "$(openssl rand -hex 24)" >> .env.local
grep AI_CEO_ACCESS_TOKEN .env.local        # copy this — it's your laptop login password

# 3. run 24/7 under pm2 (as THIS user — it owns ~/.claude)
npm install -g pm2
pm2 start ecosystem.config.cjs && pm2 save
pm2 startup                                # run the sudo command it prints (launchd)

# 4. Tailscale
brew install --cask tailscale              # then open it and sign in
tailscale ip -4                            # note the 100.x.y.z (or read it from the menu-bar app)
```

On your **laptop** (also signed into the same Tailscale account): open
**`http://100.x.y.z:4100`** → Basic Auth prompt → username anything, password = the
`AI_CEO_ACCESS_TOKEN` you copied. Done — chat + roundtable run on the Mac's subscription.

To update later: `git pull` on the branch → `pm2 restart ai-ceo-dashboard`.

---

## 1. One-time setup (on the always-on host)

**Prerequisite:** Claude Code is installed and **logged in** on this machine (you said
it's open there). The Agent SDK reads that user's `~/.claude` credentials.

```bash
# get the code
git checkout main && git pull
cd ai-ceo/dashboard
npm install

# configure
cp .env.local.example .env.local
```

Edit `.env.local`:

```ini
AI_CEO_PROVIDER=claude          # use the local subscription
AI_CEO_ACCESS_TOKEN=<paste a long random secret>   # openssl rand -hex 24
# Do NOT set ANTHROPIC_API_KEY (that would bill you per token).
```

Quick smoke test (Ctrl-C after it loads):

```bash
npm run serve        # binds 0.0.0.0:4100
# visit http://localhost:4100 on the host — Basic Auth prompts (any user, the token as password)
```

---

## 2. Keep it running 24/7

```bash
npm install -g pm2
pm2 start ecosystem.config.cjs      # starts `next dev -H 0.0.0.0 -p 4100`
pm2 save
pm2 startup                         # run the one command it prints → survives reboots
```

**Run pm2 as the user that owns `~/.claude`** (the one logged into Claude Code) — not
root, not a service account. The SDK won't find your subscription otherwise.

Ops:

```bash
pm2 logs ai-ceo-dashboard      # watch it
pm2 restart ai-ceo-dashboard   # after a git pull
pm2 status
```

To update: `git pull` on the branch → `pm2 restart ai-ceo-dashboard`.

---

## 3. Reach it from your laptop — **Tailscale (recommended)**

Tailscale is a private, encrypted mesh — no public exposure, works from anywhere, and
passes the streaming (SSE) chat/roundtable cleanly.

1. Install Tailscale on **both** machines and log into the same account: <https://tailscale.com/download>
2. On the host: `tailscale ip -4` → note its tailnet IP (e.g. `100.101.102.103`).
3. On your laptop, open **`http://100.101.102.103:4100`**.
4. Basic Auth prompts → username anything, password = your `AI_CEO_ACCESS_TOKEN`.

That's it — the dashboard, chat, and roundtable all run on the host's Claude subscription;
you're just viewing it.

**Optional HTTPS** (nicer URL, real cert): on the host run `tailscale serve --bg 4100`,
then use the `https://<host>.<tailnet>.ts.net` URL it prints. If streaming ever feels
buffered through the proxy, fall back to the direct `http://<tailnet-ip>:4100`.

### Alternative: same Wi-Fi/LAN only

If both machines are always on the same network, skip Tailscale and use the host's LAN IP:
`http://<host-lan-ip>:4100` (find it with `ipconfig getifaddr en0` on macOS / `hostname -I`
on Linux). Less flexible (only works on that network) and unencrypted on the LAN — keep
`AI_CEO_ACCESS_TOKEN` set.

---

## 4. Security checklist

- ✅ **`AI_CEO_ACCESS_TOKEN` set** whenever the app is bound to `0.0.0.0`. Without it, anyone
  who can reach `:4100` can spend your subscription tokens via chat/roundtable.
- ✅ **Tailscale** keeps it private + encrypted. **Do not** port-forward `:4100` to the public
  internet, and don't expose it through ngrok/Cloudflare without auth + TLS.
- ✅ The dashboard agents are **read-only** (Edit/Write/Bash/Task denied) — they observe and
  advise; the only writes are to `ai-ceo/` (e.g. saving a roundtable decision).
- ⚠️ `.env.local` holds your token — it's gitignored; never commit it.

---

## Troubleshooting

| Symptom | Fix |
|---|---|
| Chat/roundtable errors with an auth message | pm2 isn't running as the `~/.claude` user. Stop it, `su` to that user, restart pm2. Confirm `claude` CLI works for that user. |
| `agentAuthConfigured:false` on `/api/health` but chat still works | Expected — that flag only checks for an API key. The subscription path doesn't set one. |
| Streaming feels chunky over `tailscale serve` | Use the direct `http://<tailnet-ip>:4100` instead of the `serve` proxy URL. |
| Port 4100 in use | `pm2 delete ai-ceo-dashboard`, change the port in `ecosystem.config.cjs`, restart. |
| Want it to stop spending after N $ per call | `AI_CEO_MAX_BUDGET_USD` in `.env.local` caps each agent call. |
