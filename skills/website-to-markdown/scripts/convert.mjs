#!/usr/bin/env node

/**
 * Zero-dependency CLI helper for the website-to-markdown skill.
 * Works with Node.js 18+ and Bun.
 */

const args = process.argv.slice(2);

function printUsage() {
  console.error(
    'Usage: convert.mjs [--json] <url-or-domain>\n\n' +
      'Environment variables:\n' +
      '  WEBSITE_TO_MD_URL      Base URL of the worker (default: http://localhost:8787)\n' +
      '  RAPIDAPI_KEY           Optional X-RapidAPI-Key header\n' +
      '  RAPIDAPI_HOST          Optional X-RapidAPI-Host header\n' +
      '  RAPIDAPI_PROXY_SECRET  Optional X-RapidAPI-Proxy-Secret header'
  );
}

if (args.length === 0 || args.includes('-h') || args.includes('--help')) {
  printUsage();
  process.exit(args.length === 0 ? 1 : 0);
}

const wantJson = args.includes('--json');
const target = args.find((arg) => !arg.startsWith('-'));

if (!target) {
  console.error('Error: Missing target URL or domain.');
  printUsage();
  process.exit(1);
}

const baseUrl = (process.env.WEBSITE_TO_MD_URL || 'http://localhost:8787').replace(/\/+$/, '');
const endpoint = `${baseUrl}/convert?url=${encodeURIComponent(target)}${wantJson ? '' : '&format=markdown'}`;

const headers = {
  Accept: wantJson ? 'application/json' : 'text/markdown',
};

if (process.env.RAPIDAPI_KEY) {
  headers['X-RapidAPI-Key'] = process.env.RAPIDAPI_KEY;
}
if (process.env.RAPIDAPI_HOST) {
  headers['X-RapidAPI-Host'] = process.env.RAPIDAPI_HOST;
}
if (process.env.RAPIDAPI_PROXY_SECRET) {
  headers['X-RapidAPI-Proxy-Secret'] = process.env.RAPIDAPI_PROXY_SECRET;
}

try {
  const response = await fetch(endpoint, { headers });
  const body = await response.text();

  if (!response.ok) {
    console.error(`Request failed (${response.status} ${response.statusText}): ${body}`);
    process.exit(1);
  }

  process.stdout.write(body);
  if (!body.endsWith('\n')) {
    process.stdout.write('\n');
  }
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`Failed to reach ${baseUrl}: ${message}`);
  process.exit(1);
}
