# Convert Endpoint

Fetch a public web page and convert its HTML into Markdown.

```text
GET  /convert?url=<url-or-domain>
POST /convert
```

Both methods accept either a full `http://` or `https://` URL or a bare domain such as `example.com`. Bare domains default to `https://`.

## Authentication

Authentication is off during local development. It turns on only when both `ENVIRONMENT=production` and `RAPIDAPI_ENABLED=true` are set.

When active, the worker checks `X-RapidAPI-Proxy-Secret` against the `RAPIDAPI_PROXY_SECRET` secret (or `X-RapidAPI-Key` against `RAPIDAPI_KEY` if `RAPIDAPI_PROXY_SECRET` is not set).

- Missing header returns `401`.
- Wrong secret returns `403`.
- Missing server secret returns `500`.

## Request

### GET `/convert`

Query parameters:

- `url` (required): Target domain or URL.
- `format` (optional): Set to `markdown` or `md` to get raw Markdown instead of JSON.

```bash
curl "http://localhost:8787/convert?url=example.com"
```

### POST `/convert`

Send a JSON body with a `url` field. You can also pass `?format=markdown` or the `Accept: text/markdown` header.

```bash
curl -X POST "http://localhost:8787/convert" \
  -H "Content-Type: application/json" \
  -d '{"url":"https://hono.dev"}'
```

## Response

### JSON (default)

```json
{
  "markdown": "This domain is for use in documentation examples...",
  "sourceUrl": "https://example.com/",
  "title": "Example Domain",
  "convertedAt": "2026-12-18T05:14:36.999Z"
}
```

### Raw Markdown

Send `Accept: text/markdown` or `?format=markdown` (`?format=md`) to receive plain Markdown with `Content-Type: text/markdown; charset=utf-8` and the final URL in `X-Source-Url`.

```bash
curl -H "Accept: text/markdown" "http://localhost:8787/convert?url=https://hono.dev"
```

## Content handling and limits

- **Primary content extraction:** If the page has a `<main>` element or a single `<article>`, only that section is converted. Tags such as `header`, `nav`, `footer`, `aside`, `script`, `style`, `noscript`, `iframe`, and `svg` are ignored.
- **Absolute URLs:** Relative links and image paths are resolved against `sourceUrl`. Fenced code blocks are left untouched.
- **SSRF protection:** Non-HTTP(S) schemes, URLs with embedded credentials, `localhost`, `.local`/`.internal` hostnames, private IPv4/IPv6 ranges, and cloud metadata addresses (`169.254.169.254`) are blocked.
- **Redirects and timeouts:** Up to 5 redirects are followed, and each redirect target goes through the same URL checks. Upstream requests time out after 10 seconds.
- **Content type and size:** Only `text/html` and `application/xhtml+xml` responses up to 2 MiB are accepted.
- **Static HTML only:** The worker uses `fetch()` without a headless browser, so pages rendered entirely by client-side JavaScript may return empty or minimal content.

## Errors

Error responses return JSON with `error` and `code` fields:

```json
{
  "error": "Private, loopback, or metadata addresses are not allowed",
  "code": "BLOCKED_URL"
}
```

- `400` (`MISSING_URL`, `INVALID_URL`, `BLOCKED_URL`): Missing, malformed, or disallowed URL.
- `413` (`PAYLOAD_TOO_LARGE`): Response body exceeds 2 MiB.
- `422` (`UNSUPPORTED_CONTENT_TYPE`): Target did not return HTML.
- `502` (`UPSTREAM_FETCH_ERROR`): Target returned a non-2xx status, failed to connect, or exceeded 5 redirects.
- `504` (`UPSTREAM_TIMEOUT`): Upstream request timed out after 10 seconds.
- `500` (`INTERNAL_ERROR`): Unexpected server failure.
