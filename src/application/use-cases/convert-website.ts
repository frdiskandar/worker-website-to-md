import { ConversionResult } from '@model/entities';
import { FetchClient, MarkdownConverter } from '@model/repositories';
import { normalizeAndValidateUrl } from '@application/utils/url-validator';

/** Fetches a target webpage and converts its HTML content to Markdown. */
export class ConvertWebsiteUseCase {
  constructor(
    private readonly fetchClient: FetchClient,
    private readonly converter: MarkdownConverter
  ) {}

  async execute(rawUrl: string): Promise<ConversionResult> {
    const normalizedUrl = normalizeAndValidateUrl(rawUrl);
    const content = await this.fetchClient.fetchHtml(normalizedUrl);
    const markdown = this.converter.convert(content.html, content.url);

    return {
      markdown,
      sourceUrl: content.url,
      title: content.title,
      convertedAt: new Date(),
    };
  }
}
