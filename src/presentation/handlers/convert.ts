import { Context } from 'hono';
import { ContentfulStatusCode } from 'hono/utils/http-status';
import { ConvertWebsiteUseCase } from '@application/use-cases/convert-website';
import { AppError } from '@model/errors';

function wantsRawMarkdown(c: Context): boolean {
  const format = c.req.query('format')?.toLowerCase();
  if (format === 'markdown' || format === 'md') {
    return true;
  }
  const accept = c.req.header('accept')?.toLowerCase() ?? '';
  return accept.includes('text/markdown');
}

/** Creates an HTTP handler for GET/POST /convert backed by the given use case. */
export function createConvertHandler(useCase: ConvertWebsiteUseCase) {
  return async function convertHandler(c: Context) {
    try {
      let rawUrl: string | undefined;

      if (c.req.method === 'GET') {
        rawUrl = c.req.query('url');
        if (!rawUrl) {
          return c.json({ error: 'URL query parameter is required', code: 'MISSING_URL' }, 400);
        }
      } else {
        const body = await c.req.json<{ url?: string }>().catch(() => ({ url: undefined }));
        rawUrl = body.url;
        if (!rawUrl) {
          return c.json({ error: 'URL is required in request body', code: 'MISSING_URL' }, 400);
        }
      }

      const result = await useCase.execute(rawUrl);

      if (wantsRawMarkdown(c)) {
        return c.text(result.markdown, 200, {
          'Content-Type': 'text/markdown; charset=utf-8',
          'X-Source-Url': result.sourceUrl,
        });
      }

      return c.json({
        markdown: result.markdown,
        sourceUrl: result.sourceUrl,
        title: result.title,
        convertedAt: result.convertedAt.toISOString(),
      });
    } catch (error) {
      if (error instanceof AppError) {
        return c.json(
          { error: error.message, code: error.code },
          error.statusCode as ContentfulStatusCode
        );
      }

      console.error('Conversion error:', error);
      return c.json({ error: 'Failed to convert website', code: 'INTERNAL_ERROR' }, 500);
    }
  };
}
