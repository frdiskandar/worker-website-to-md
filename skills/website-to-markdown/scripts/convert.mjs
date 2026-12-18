#!/usr/bin/env node

/**
 * Standalone, zero-dependency Website-to-Markdown CLI for AI agents.
 * Runs locally using built-in fetch() (Node.js 18+ or Bun) — no server or install required.
 */

const MAX_BYTES = 2 * 1024 * 1024; // 2 MiB
const TIMEOUT_MS = 10_000;
const MAX_REDIRECTS = 5;

const args = process.argv.slice(2);

function printUsage() {
  console.error('Usage: convert.mjs [--json] <url-or-domain>');
}

if (args.length === 0 || args.includes('-h') || args.includes('--help')) {
  printUsage();
  process.exit(args.length === 0 ? 1 : 0);
}

const wantJson = args.includes('--json');
const rawInput = args.find((a) => !a.startsWith('-'));

if (!rawInput) {
  console.error('Error: Missing URL or domain.');
  printUsage();
  process.exit(1);
}

function normalizeUrl(input) {
  const trimmed = input.trim();
  if (!trimmed) throw new Error('URL cannot be empty');
  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  let parsed;
  try {
    parsed = new URL(withScheme);
  } catch {
    throw new Error(`Invalid URL: ${input}`);
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error(`Unsupported protocol: ${parsed.protocol}`);
  }
  if (parsed.username || parsed.password) {
    throw new Error('URLs with embedded credentials are not allowed');
  }
  return parsed;
}

function isBlockedHost(hostname) {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    return true;
  }
  // IPv4 private / loopback / link-local
  const ipv4 = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4) {
    const [, a, b] = ipv4.map(Number);
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
  }
  // IPv6 loopback / unique local / link-local
  if (host === '::1' || host === '::' || host.startsWith('fc') || host.startsWith('fd') || host.startsWith('fe80:')) {
    return true;
  }
  return false;
}

async function fetchHtml(startUrl) {
  let currentUrl = startUrl;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    for (let redirects = 0; redirects <= MAX_REDIRECTS; redirects++) {
      if (isBlockedHost(currentUrl.hostname)) {
        throw new Error(`Blocked private or local host: ${currentUrl.hostname}`);
      }

      const res = await fetch(currentUrl.toString(), {
        method: 'GET',
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          'User-Agent': 'website-to-markdown-skill/1.0 (+https://github.com/frdiskandar/worker-website-to-md)',
          Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8',
        },
      });

      if (res.status >= 300 && res.status < 400) {
        const location = res.headers.get('location');
        if (!location) throw new Error(`Redirect (${res.status}) without Location header`);
        if (redirects === MAX_REDIRECTS) throw new Error(`Exceeded maximum redirects (${MAX_REDIRECTS})`);
        currentUrl = normalizeUrl(new URL(location, currentUrl).toString());
        continue;
      }

      if (!res.ok) {
        throw new Error(`HTTP ${res.status} ${res.statusText}`);
      }

      const contentType = (res.headers.get('content-type') || '').toLowerCase();
      if (!contentType.includes('text/html') && !contentType.includes('application/xhtml+xml')) {
        throw new Error(`Unsupported content type: ${contentType || 'unknown'}`);
      }

      const contentLength = Number(res.headers.get('content-length') || 0);
      if (contentLength > MAX_BYTES) {
        throw new Error(`Response exceeds 2 MiB limit (${contentLength} bytes)`);
      }

      const buf = await res.arrayBuffer();
      if (buf.byteLength > MAX_BYTES) {
        throw new Error(`Response exceeds 2 MiB limit (${buf.byteLength} bytes)`);
      }

      return {
        html: new TextDecoder('utf-8').decode(buf),
        sourceUrl: currentUrl.toString(),
      };
    }
    throw new Error('Too many redirects');
  } finally {
    clearTimeout(timer);
  }
}

function decodeEntities(str) {
  const named = {
    amp: '&',
    lt: '<',
    gt: '>',
    quot: '"',
    apos: "'",
    '#39': "'",
    nbsp: ' ',
    ndash: '–',
    mdash: '—',
    hellip: '…',
    copy: '©',
    reg: '®',
    trade: '™',
    laquo: '«',
    raquo: '»',
  };
  return str.replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z0-9]+);/g, (_, entity) => {
    if (entity.startsWith('#x') || entity.startsWith('#X')) {
      const code = parseInt(entity.slice(2), 16);
      return Number.isNaN(code) ? _ : String.fromCodePoint(code);
    }
    if (entity.startsWith('#')) {
      const code = parseInt(entity.slice(1), 10);
      return Number.isNaN(code) ? _ : String.fromCodePoint(code);
    }
    return named[entity] ?? _;
  });
}

function resolveUrl(href, baseUrl) {
  if (!href) return '';
  const trimmed = href.trim();
  if (!trimmed || trimmed.startsWith('#') || /^(mailto:|tel:|javascript:|data:)/i.test(trimmed)) {
    return trimmed;
  }
  try {
    return new URL(trimmed, baseUrl).toString();
  } catch {
    return trimmed;
  }
}

function stripIgnoredBlocks(html) {
  let out = html.replace(/<!--[\s\S]*?-->/g, '');
  const ignored = ['script', 'style', 'noscript', 'iframe', 'svg', 'header', 'nav', 'footer', 'aside'];
  for (const tag of ignored) {
    const re = new RegExp(`<${tag}\\b[^>]*>[\\s\\S]*?<\\/${tag}>`, 'gi');
    out = out.replace(re, '');
  }
  return out;
}

function extractTitle(html) {
  const m = html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i);
  return m ? decodeEntities(m[1].replace(/\s+/g, ' ').trim()) : '';
}

function extractPrimaryHtml(html) {
  const mainMatch = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i);
  if (mainMatch) return mainMatch[1];

  const articles = [...html.matchAll(/<article\b[^>]*>([\s\S]*?)<\/article>/gi)];
  if (articles.length === 1) return articles[0][1];

  const bodyMatch = html.match(/<body\b[^>]*>([\s\S]*?)<\/body>/i);
  return bodyMatch ? bodyMatch[1] : html;
}

function getAttr(attrs, name) {
  const re = new RegExp(`${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i');
  const m = attrs.match(re);
  return m ? decodeEntities(m[1] ?? m[2] ?? m[3] ?? '') : '';
}

function stripTags(html) {
  return decodeEntities(html.replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim();
}

function htmlToMarkdown(rawHtml, baseUrl) {
  const cleaned = stripIgnoredBlocks(extractPrimaryHtml(rawHtml));

  // Protect <pre><code> blocks first
  const codeBlocks = [];
  let md = cleaned.replace(/<pre\b([^>]*)>([\s\S]*?)<\/pre>/gi, (_, preAttrs, inner) => {
    const codeMatch = inner.match(/^<code\b([^>]*)>([\s\S]*?)<\/code>$/i);
    const codeAttrs = codeMatch ? codeMatch[1] : preAttrs;
    const rawCode = codeMatch ? codeMatch[2] : inner;
    const langMatch = codeAttrs.match(/language-([a-zA-Z0-9_-]+)/i);
    const lang = langMatch ? langMatch[1] : '';
    const text = decodeEntities(rawCode.replace(/<[^>]+>/g, '')).replace(/^\n+|\n+$/g, '');
    const token = `\n\n@@CODEBLOCK_${codeBlocks.length}@@\n\n`;
    codeBlocks.push(`\`\`\`${lang}\n${text}\n\`\`\``);
    return token;
  });

  // Inline code
  md = md.replace(/<code\b[^>]*>([\s\S]*?)<\/code>/gi, (_, inner) => {
    const text = decodeEntities(inner.replace(/<[^>]+>/g, '')).trim();
    return text ? `\`${text}\`` : '';
  });

  // Images
  md = md.replace(/<img\b([^>]*)\/?>/gi, (_, attrs) => {
    const src = resolveUrl(getAttr(attrs, 'src'), baseUrl);
    if (!src) return '';
    const alt = getAttr(attrs, 'alt').replace(/[\[\]]/g, '');
    return `![${alt}](${src})`;
  });

  // Links (handle inner images or text)
  md = md.replace(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi, (_, attrs, inner) => {
    const href = resolveUrl(getAttr(attrs, 'href'), baseUrl);
    const text = inner.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
    const decodedText = decodeEntities(text);
    if (!href) return decodedText;
    if (!decodedText) return '';
    return `[${decodedText}](${href})`;
  });

  // Headings h1-h6
  md = md.replace(/<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>/gi, (_, level, inner) => {
    const text = inner.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
    const decoded = decodeEntities(text);
    return decoded ? `\n\n${'#'.repeat(Number(level))} ${decoded}\n\n` : '';
  });

  // Blockquotes
  md = md.replace(/<blockquote\b[^>]*>([\s\S]*?)<\/blockquote>/gi, (_, inner) => {
    const lines = stripTags(inner)
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
      .map((l) => `> ${l}`);
    return lines.length ? `\n\n${lines.join('\n')}\n\n` : '';
  });

  // Tables
  md = md.replace(/<table\b[^>]*>([\s\S]*?)<\/table>/gi, (_, tableInner) => {
    const rows = [...tableInner.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)];
    if (rows.length === 0) return '';
    const matrix = rows.map((r) =>
      [...r[1].matchAll(/<(t[hd])\b[^>]*>([\s\S]*?)<\/\1>/gi)].map((c) => stripTags(c[2]).replace(/\|/g, '\\|'))
    );
    const valid = matrix.filter((r) => r.length > 0);
    if (valid.length === 0) return '';
    const cols = Math.max(...valid.map((r) => r.length));
    const pad = (r) => [...r, ...Array(cols - r.length).fill('')];
    const header = `| ${pad(valid[0]).join(' | ')} |`;
    const sep = `| ${Array(cols).fill('---').join(' | ')} |`;
    const body = valid.slice(1).map((r) => `| ${pad(r).join(' | ')} |`);
    return `\n\n${[header, sep, ...body].join('\n')}\n\n`;
  });

  // Lists (ordered & unordered, simple nesting)
  md = md.replace(/<ol\b[^>]*>([\s\S]*?)<\/ol>/gi, (_, inner) => {
    let idx = 1;
    const items = [...inner.matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/gi)]
      .map((m) => `${idx++}. ${m[1].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim()}`)
      .filter(Boolean);
    return items.length ? `\n\n${decodeEntities(items.join('\n'))}\n\n` : '';
  });

  md = md.replace(/<ul\b[^>]*>([\s\S]*?)<\/ul>/gi, (_, inner) => {
    const items = [...inner.matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/gi)]
      .map((m) => `- ${m[1].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim()}`)
      .filter((s) => s !== '- ');
    return items.length ? `\n\n${decodeEntities(items.join('\n'))}\n\n` : '';
  });

  // Formatting
  md = md.replace(/<(strong|b)\b[^>]*>([\s\S]*?)<\/\1>/gi, (_, __, inner) => `**${inner.trim()}**`);
  md = md.replace(/<(em|i)\b[^>]*>([\s\S]*?)<\/\1>/gi, (_, __, inner) => `*${inner.trim()}*`);
  md = md.replace(/<(del|s)\b[^>]*>([\s\S]*?)<\/\1>/gi, (_, __, inner) => `~~${inner.trim()}~~`);
  md = md.replace(/<hr\b[^>]*\/?>/gi, '\n\n---\n\n');
  md = md.replace(/<br\b[^>]*\/?>/gi, '\n');

  // Block-level spacing
  md = md.replace(/<\/(p|div|section|article|tr|li)>/gi, '\n\n');
  md = md.replace(/<[^>]+>/g, '');
  md = decodeEntities(md);

  // Normalize whitespace outside code blocks
  md = md
    .split('\n')
    .map((line) => line.replace(/[ \t]+/g, ' ').trimEnd())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  // Restore code blocks
  md = md.replace(/@@CODEBLOCK_(\d+)@@/g, (_, idx) => codeBlocks[Number(idx)] ?? '');
  return md.replace(/\n{3,}/g, '\n\n').trim();
}

try {
  const targetUrl = normalizeUrl(rawInput);
  const { html, sourceUrl } = await fetchHtml(targetUrl);
  const title = extractTitle(html);
  const markdown = htmlToMarkdown(html, sourceUrl);

  if (wantJson) {
    process.stdout.write(
      JSON.stringify(
        {
          markdown,
          sourceUrl,
          title,
          convertedAt: new Date().toISOString(),
        },
        null,
        2
      ) + '\n'
    );
  } else {
    process.stdout.write(markdown + '\n');
  }
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`Error: ${message}`);
  process.exit(1);
}
