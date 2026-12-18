import { BlockedUrlError, InvalidUrlError } from '@model/errors';

const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  'localhost.localdomain',
  'ip6-localhost',
  'ip6-loopback',
  'metadata.google.internal',
  'metadata',
]);

function isPrivateOrReservedIpv4(ip: string): boolean {
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
    return false;
  }

  const [a, b] = parts;
  return (
    a === 0 || // 0.0.0.0/8
    a === 10 || // 10.0.0.0/8
    a === 127 || // 127.0.0.0/8 loopback
    (a === 169 && b === 254) || // 169.254.0.0/16 link-local & cloud metadata
    (a === 172 && b >= 16 && b <= 31) || // 172.16.0.0/12
    (a === 192 && b === 168) || // 192.168.0.0/16
    (a === 100 && b >= 64 && b <= 127) // 100.64.0.0/10 CGNAT
  );
}

function isPrivateOrReservedIpv6(hostname: string): boolean {
  const bare = hostname.replace(/^\[|\]$/g, '').toLowerCase();
  if (!bare.includes(':')) return false;

  return (
    bare === '::1' ||
    bare === '::' ||
    bare.startsWith('fe80:') || // link-local
    bare.startsWith('fc') || // unique local fc00::/7
    bare.startsWith('fd') || // unique local fc00::/7
    bare.startsWith('::ffff:') // IPv4-mapped IPv6
  );
}

/**
 * Normalizes a domain or URL string to an HTTPS/HTTP URL and blocks
 * non-HTTP(S) protocols, credentials, and private/internal hosts (SSRF protection).
 */
export function normalizeAndValidateUrl(rawInput: string): string {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    throw new InvalidUrlError('URL is required');
  }

  const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;

  let parsed: URL;
  try {
    parsed = new URL(withProtocol);
  } catch {
    throw new InvalidUrlError();
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new InvalidUrlError('Only http and https protocols are supported');
  }

  if (parsed.username || parsed.password) {
    throw new BlockedUrlError('URLs with embedded credentials are not allowed');
  }

  const hostname = parsed.hostname.toLowerCase();
  if (!hostname) {
    throw new InvalidUrlError('Invalid hostname');
  }

  if (
    BLOCKED_HOSTNAMES.has(hostname) ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal') ||
    isPrivateOrReservedIpv4(hostname) ||
    isPrivateOrReservedIpv6(hostname)
  ) {
    throw new BlockedUrlError('Private, loopback, or metadata addresses are not allowed');
  }

  if (!hostname.includes('.') && !hostname.startsWith('[')) {
    throw new InvalidUrlError('Invalid hostname');
  }

  return parsed.toString();
}
