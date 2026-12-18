import { describe, expect, it } from 'vitest';
import { normalizeAndValidateUrl } from '@application/utils/url-validator';
import { BlockedUrlError, InvalidUrlError } from '@model/errors';

describe('normalizeAndValidateUrl', () => {
  it('prefixes https:// for domain-only input', () => {
    expect(normalizeAndValidateUrl('example.com')).toBe('https://example.com/');
    expect(normalizeAndValidateUrl('  docs.example.com/guide  ')).toBe(
      'https://docs.example.com/guide'
    );
  });

  it('keeps valid http and https URLs', () => {
    expect(normalizeAndValidateUrl('https://example.com/path?a=1')).toBe(
      'https://example.com/path?a=1'
    );
    expect(normalizeAndValidateUrl('http://example.com')).toBe('http://example.com/');
  });

  it('rejects empty or malformed URLs', () => {
    expect(() => normalizeAndValidateUrl('')).toThrow(InvalidUrlError);
    expect(() => normalizeAndValidateUrl('   ')).toThrow(InvalidUrlError);
    expect(() => normalizeAndValidateUrl('not-a-domain')).toThrow(InvalidUrlError);
  });

  it('rejects non-http(s) protocols', () => {
    expect(() => normalizeAndValidateUrl('ftp://example.com')).toThrow(InvalidUrlError);
    expect(() => normalizeAndValidateUrl('file:///etc/passwd')).toThrow(InvalidUrlError);
    expect(() => normalizeAndValidateUrl('javascript:alert(1)')).toThrow(InvalidUrlError);
  });

  it('blocks embedded credentials', () => {
    expect(() => normalizeAndValidateUrl('https://user:pass@example.com')).toThrow(BlockedUrlError);
  });

  it('blocks localhost, private IPv4, link-local metadata, and internal hostnames', () => {
    const blocked = [
      'http://localhost:8787',
      'http://127.0.0.1/admin',
      'http://169.254.169.254/latest/meta-data',
      'http://10.0.0.1',
      'http://172.16.0.1',
      'http://192.168.1.1',
      'http://[::1]/',
      'http://service.internal',
      'http://printer.local',
    ];

    for (const target of blocked) {
      expect(() => normalizeAndValidateUrl(target)).toThrow(BlockedUrlError);
    }
  });
});
