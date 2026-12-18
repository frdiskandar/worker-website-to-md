import { Hono } from 'hono';
import { describe, expect, it } from 'vitest';
import { ConvertWebsiteUseCase } from '@application/use-cases/convert-website';
import { NodeHtmlMarkdownConverter } from '@infrastructure/converter/node-html-markdown-converter';
import { UnsupportedContentTypeError, UpstreamFetchError } from '@model/errors';
import { FetchClient } from '@model/repositories';
import { createConvertHandler } from '@presentation/handlers/convert';

describe('ConvertWebsiteUseCase & createConvertHandler', () => {
  it('returns ConversionResult with markdown, title, and sourceUrl', async () => {
    const fakeFetch: FetchClient = {
      async fetchHtml(url) {
        return {
          url,
          html: '<h1>Example</h1><p>Hello</p>',
          title: 'Example Domain',
          fetchedAt: new Date('2026-01-01T00:00:00.000Z'),
        };
      },
    };

    const useCase = new ConvertWebsiteUseCase(fakeFetch, new NodeHtmlMarkdownConverter());
    const app = new Hono();
    app.get('/convert', createConvertHandler(useCase));

    const res = await app.request('/convert?url=example.com');
    expect(res.status).toBe(200);

    const body = (await res.json()) as {
      markdown: string;
      sourceUrl: string;
      title?: string;
      convertedAt: string;
    };
    expect(body.markdown).toContain('# Example');
    expect(body.sourceUrl).toBe('https://example.com/');
    expect(body.title).toBe('Example Domain');
    expect(body.convertedAt).toBeTruthy();

    const rawRes = await app.request('/convert?url=example.com&format=markdown');
    expect(rawRes.status).toBe(200);
    expect(rawRes.headers.get('content-type')).toContain('text/markdown');
    expect(rawRes.headers.get('x-source-url')).toBe('https://example.com/');
    expect(await rawRes.text()).toContain('# Example');

    const acceptRes = await app.request('/convert?url=example.com', {
      headers: { Accept: 'text/markdown' },
    });
    expect(acceptRes.status).toBe(200);
    expect(acceptRes.headers.get('content-type')).toContain('text/markdown');
  });

  it('maps domain errors to appropriate HTTP status codes', async () => {
    const failingFetch: FetchClient = {
      async fetchHtml(url) {
        if (url.includes('pdf.example.com')) {
          throw new UnsupportedContentTypeError('application/pdf');
        }
        throw new UpstreamFetchError('Upstream request timed out', 504, 'UPSTREAM_TIMEOUT');
      },
    };

    const useCase = new ConvertWebsiteUseCase(failingFetch, new NodeHtmlMarkdownConverter());
    const app = new Hono();
    app.get('/convert', createConvertHandler(useCase));

    const ssrfRes = await app.request('/convert?url=http://127.0.0.1');
    expect(ssrfRes.status).toBe(400);

    const pdfRes = await app.request('/convert?url=pdf.example.com');
    expect(pdfRes.status).toBe(422);

    const timeoutRes = await app.request('/convert?url=slow.example.com');
    expect(timeoutRes.status).toBe(504);
  });
});
