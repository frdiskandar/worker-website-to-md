---
name: website-to-markdown
description: Convert any public web page URL or domain into clean, LLM-ready Markdown using the worker-website-to-md API. Use when you need to fetch, read, or extract documentation, articles, or web pages as Markdown.
---

# Website to Markdown

Fetch a public web page and convert its HTML into clean Markdown via the `worker-website-to-md` endpoint.

## When to Use

- Reading documentation, blog posts, READMEs, or articles from a public URL or bare domain (e.g. `hono.dev`, `https://example.com`).
- Extracting clean primary content (`<main>` / `<article>`) with navigation chrome stripped and relative links resolved to absolute URLs.

**Limitations:**
- Static/SSR HTML only: pages rendered entirely by client-side JavaScript (CSR/SPA) may return minimal content.
- Public URLs only: `localhost`, private/loopback IPs, `.local`/`.internal` hosts, and non-HTTP(S) schemes are blocked.
- Max 2 MiB HTML, 10s timeout, up to 5 redirects.

## Configuration

Set environment variables before running (defaults to local dev if unset):

- `WEBSITE_TO_MD_URL` — Base URL of the deployed Worker or RapidAPI endpoint (default: `http://localhost:8787`).
- `RAPIDAPI_KEY` — Optional `X-RapidAPI-Key` header when calling through RapidAPI.
- `RAPIDAPI_HOST` — Optional `X-RapidAPI-Host` header when calling through RapidAPI.
- `RAPIDAPI_PROXY_SECRET` — Optional `X-RapidAPI-Proxy-Secret` header when calling the Worker directly in production with RapidAPI auth enabled.

## Usage

### Option 1: Bundled Script (Node.js 18+ or Bun)

Run `scripts/convert.mjs` from this skill directory:

```bash
# Raw Markdown (default)
node scripts/convert.mjs https://hono.dev
bun scripts/convert.mjs example.com

# Full JSON metadata (markdown, sourceUrl, title, convertedAt)
node scripts/convert.mjs --json https://hono.dev
```

### Option 2: Direct `curl`

```bash
# Raw Markdown via Accept header
curl -sS -H "Accept: text/markdown" \
  "${WEBSITE_TO_MD_URL:-http://localhost:8787}/convert?url=https://hono.dev"

# JSON response
curl -sS "${WEBSITE_TO_MD_URL:-http://localhost:8787}/convert?url=example.com"

# With RapidAPI headers
curl -sS -H "Accept: text/markdown" \
  -H "X-RapidAPI-Key: $RAPIDAPI_KEY" \
  -H "X-RapidAPI-Host: $RAPIDAPI_HOST" \
  "$WEBSITE_TO_MD_URL/convert?url=https://hono.dev"
```

## Error Codes

- `400` (`MISSING_URL`, `INVALID_URL`, `BLOCKED_URL`): Missing, malformed, or private/disallowed URL.
- `401` / `403`: Missing or invalid RapidAPI authentication header.
- `413` (`PAYLOAD_TOO_LARGE`): Target HTML exceeds 2 MiB.
- `422` (`UNSUPPORTED_CONTENT_TYPE`): Target did not return `text/html` or `application/xhtml+xml`.
- `502` (`UPSTREAM_FETCH_ERROR`): Upstream returned non-2xx, failed to connect, or exceeded 5 redirects.
- `504` (`UPSTREAM_TIMEOUT`): Upstream timed out after 10 seconds.
