export interface WebsiteContent {
  url: string;
  html: string;
  title?: string;
  contentType?: string;
  fetchedAt: Date;
}

export interface ConversionResult {
  markdown: string;
  sourceUrl: string;
  title?: string;
  convertedAt: Date;
}
