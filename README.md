# worker-website-to-md

Cloudflare Worker that fetches public web pages and converts their HTML into clean, LLM-ready Markdown. Includes an installable AI agent skill (`website-to-markdown`).

## API Endpoint

See [docs/convert-endpoint.md](docs/convert-endpoint.md) for full endpoint documentation (`GET /convert`, `POST /convert`, RapidAPI auth, content negotiation, and error codes).

## Install as an AI Agent Skill

Install the `website-to-markdown` skill into your AI coding agent (Claude Code, Cursor, Codex, OpenCode, Antigravity, etc.) using the [Skills CLI](https://skills.sh/):

```bash
# npx
npx skills add frdiskandar/worker-website-to-md

# bunx
bunx skills add frdiskandar/worker-website-to-md

# pnpm
pnpm dlx skills add frdiskandar/worker-website-to-md
```

To install globally for all projects or target this specific skill:

```bash
npx skills add frdiskandar/worker-website-to-md --skill website-to-markdown -g
```

### Skill Configuration

Set `WEBSITE_TO_MD_URL` to your deployed Worker or RapidAPI base URL (defaults to `http://localhost:8787` for local development):

```bash
export WEBSITE_TO_MD_URL="https://your-worker.workers.dev"
```

If RapidAPI authentication is enabled, also set `RAPIDAPI_KEY` (and `RAPIDAPI_HOST` when calling via RapidAPI, or `RAPIDAPI_PROXY_SECRET` when calling the Worker directly).

## Local Development

```bash
bun install
bun run dev
bun run test
bun run typecheck
```
