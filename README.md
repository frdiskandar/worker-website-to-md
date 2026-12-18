# worker-website-to-md

This repository contains two independent components:

1. **Cloudflare Worker API (`src/`)** — Deployable HTTP API (`GET /convert`, `POST /convert`) with optional RapidAPI authentication. See [docs/convert-endpoint.md](docs/convert-endpoint.md).
2. **Standalone AI Agent Skill (`skills/website-to-markdown/`)** — Zero-setup, zero-dependency local skill that converts websites to Markdown directly on the user's machine (no Worker deployment or API key needed).

## Install the AI Agent Skill

Install `website-to-markdown` into your AI coding agent (Claude Code, Cursor, Codex, OpenCode, Antigravity, etc.) using `npx`, `bunx`, or `pnpm`:

```bash
# npx
npx skills add frdiskandar/worker-website-to-md

# bunx
bunx skills add frdiskandar/worker-website-to-md

# pnpm
pnpm dlx skills add frdiskandar/worker-website-to-md
```

Install globally for all projects:

```bash
npx skills add frdiskandar/worker-website-to-md --skill website-to-markdown -g
```

Once installed, the agent runs `scripts/convert.mjs` locally using Node.js (18+) or Bun with no extra setup.

## Cloudflare Worker Development

```bash
bun install
bun run dev
bun run test
bun run typecheck
```
