import { WebsiteContent } from '@model/entities';
import {
  PayloadTooLargeError,
  UnsupportedContentTypeError,
  UpstreamFetchError,
} from '@model/errors';
import { FetchClient } from '@model/repositories';
import { normalizeAndValidateUrl } from '@application/utils/url-validator';

const REQUEST_TIMEOUT_MS = 10_000;
const MAX_REDIRECTS = 5;
const MAX_HTML_BYTES = 2 * 1024 * 1024; // 2 MiB

/** Fetches HTML from public HTTP(S) URLs with SSRF, timeout, content-type, and size guards. */
export class CloudflareFetchClient implements FetchClient {
  async fetchHtml(url: string): Promise<WebsiteContent> {
    let currentUrl = url;

    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      let response: Response;
      try {
        response = await fetch(currentUrl, {
          headers: {
            'User-Agent': 'Mozilla/5.0 (compatible; WebsiteToMarkdown/1.0)',
            Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8',
          },
          redirect: 'manual',
          signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
          cf: {
            cacheTtl: 300,
            cacheEverything: false,
          },
        });
      } catch (error) {
        if (error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError')) {
          throw new UpstreamFetchError('Upstream request timed out', 504, 'UPSTREAM_TIMEOUT');
        }
        throw new UpstreamFetchError(
          `Failed to reach target URL: ${error instanceof Error ? error.message : 'unknown error'}`
        );
      }

      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get('location');
        if (!location) {
          throw new UpstreamFetchError('Upstream redirect missing Location header');
        }
        const resolved = new URL(location, currentUrl).toString();
        currentUrl = normalizeAndValidateUrl(resolved);
        continue;
      }

      if (!response.ok) {
        throw new UpstreamFetchError(
          `Upstream returned ${response.status} ${response.statusText}`,
          502
        );
      }

      const contentType = response.headers.get('content-type') ?? '';
      if (
        contentType &&
        !contentType.toLowerCase().includes('text/html') &&
        !contentType.toLowerCase().includes('application/xhtml+xml')
      ) {
        throw new UnsupportedContentTypeError(contentType);
      }

      const contentLengthHeader = response.headers.get('content-length');
      if (contentLengthHeader) {
        const declaredBytes = Number(contentLengthHeader);
        if (!Number.isNaN(declaredBytes) && declaredBytes > MAX_HTML_BYTES) {
          throw new PayloadTooLargeError(MAX_HTML_BYTES);
        }
      }

      const html = await response.text();
      if (new TextEncoder().encode(html).byteLength > MAX_HTML_BYTES) {
        throw new PayloadTooLargeError(MAX_HTML_BYTES);
      }

      const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);

      return {
        url: currentUrl,
        html,
        title: titleMatch?.[1]?.trim(),
        contentType,
        fetchedAt: new Date(),
      };
    }

    throw new UpstreamFetchError(`Exceeded maximum redirects (${MAX_REDIRECTS})`);
  }
}
