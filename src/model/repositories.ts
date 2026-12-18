import { WebsiteContent } from './entities';

export interface FetchClient {
  fetchHtml(url: string): Promise<WebsiteContent>;
}

export interface MarkdownConverter {
  convert(html: string, baseUrl?: string): string;
}