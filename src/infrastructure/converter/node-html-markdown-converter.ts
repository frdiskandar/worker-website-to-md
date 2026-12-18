import { NodeHtmlMarkdown } from 'node-html-markdown';
import { MarkdownConverter } from '@model/repositories';

const converter = new NodeHtmlMarkdown({
  preferNativeParser: false,
  codeBlockStyle: 'fenced',
  bulletMarker: '-',
  maxConsecutiveNewlines: 2,
  ignore: ['script', 'style', 'noscript', 'iframe', 'svg', 'header', 'nav', 'footer', 'aside'],
});

function extractPrimaryHtml(html: string): string {
  const mainMatch = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i);
  if (mainMatch?.[1]?.trim()) {
    return mainMatch[1];
  }

  const articleMatches = html.match(/<article\b[^>]*>[\s\S]*?<\/article>/gi);
  if (articleMatches?.length === 1) {
    return articleMatches[0];
  }

  return html;
}

function resolveUrl(rawUrl: string, baseUrl: string): string {
  const trimmed = rawUrl.trim();
  if (
    !trimmed ||
    trimmed.startsWith('#') ||
    /^(https?:|mailto:|tel:|javascript:|data:)/i.test(trimmed)
  ) {
    return rawUrl;
  }

  try {
    return new URL(trimmed, baseUrl).toString();
  } catch {
    return rawUrl;
  }
}

function resolveMarkdownUrls(markdown: string, baseUrl: string): string {
  // Split on fenced code blocks so code examples are never rewritten.
  const segments = markdown.split(/(```[\s\S]*?```)/g);
  return segments
    .map((segment, index) => {
      if (index % 2 === 1) return segment;
      return segment.replace(/(!?\[[^\]]*\]\()([^)\s]+)(\))/g, (_m, prefix, url, suffix) => {
        return `${prefix}${resolveUrl(url, baseUrl)}${suffix}`;
      });
    })
    .join('');
}

/** Converts HTML documents to clean Markdown with primary-content extraction and URL resolution. */
export class NodeHtmlMarkdownConverter implements MarkdownConverter {
  convert(html: string, baseUrl?: string): string {
    const primaryHtml = extractPrimaryHtml(html);
    const markdown = converter.translate(primaryHtml).trim();
    return baseUrl ? resolveMarkdownUrls(markdown, baseUrl) : markdown;
  }
}
