---
name: website-to-markdown
description: Fetch any public web page URL or domain and convert it to clean, LLM-ready Markdown locally on your machine with zero setup. Use when you need to read, extract, or summarize web pages, documentation, or articles as Markdown.
---

# Website to Markdown

Convert any public web page URL or bare domain into clean Markdown directly on your local machine — no API server, deployment, or dependencies required.

## Usage

Run `scripts/convert.mjs` with Node.js (18+) or Bun:

```bash
# Raw Markdown (default)
node scripts/convert.mjs https://hono.dev
bun scripts/convert.mjs example.com

# JSON output (markdown, sourceUrl, title, convertedAt)
node scripts/convert.mjs --json https://hono.dev
```

## What It Does

- **URL normalization:** Accepts full `http://` / `https://` URLs or bare domains like `example.com` (defaults to `https://`).
- **Primary content extraction:** Prioritizes `<main>` or a single `<article>` and strips `<header>`, `<nav>`, `<footer>`, `<aside>`, `<script>`, `<style>`, `<noscript>`, `<iframe>`, and `<svg>`.
- **Absolute URL resolution:** Resolves relative links and image paths against the final `sourceUrl`.
- **Safe local execution:** Blocks `localhost`, private/loopback IPs, `.local`/`.internal` hosts, enforces a 10s timeout, max 5 redirects, and 2 MiB HTML limit.

## Limitations

- **Static / SSR HTML only:** Uses `fetch()` without a headless browser, so pages rendered entirely by client-side JavaScript (CSR/SPA) may return minimal content.
