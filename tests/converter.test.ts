import { describe, expect, it } from 'vitest';
import { NodeHtmlMarkdownConverter } from '@infrastructure/converter/node-html-markdown-converter';

describe('NodeHtmlMarkdownConverter', () => {
  const converter = new NodeHtmlMarkdownConverter();

  it('converts headings, emphasis, links, and lists to Markdown', () => {
    const html = `
      <main>
        <h1>Title</h1>
        <p>Hello <strong>world</strong>, read <a href="https://example.com">docs</a>.</p>
        <ul><li>One</li><li>Two</li></ul>
      </main>
    `;

    const md = converter.convert(html);
    expect(md).toContain('# Title');
    expect(md).toContain('**world**');
    expect(md).toContain('[docs](https://example.com)');
    expect(md).toContain('- One');
  });

  it('extracts primary content and strips header, nav, footer, script, and style', () => {
    const html = `
      <header><a href="/skip">Skip to content</a></header>
      <nav><a href="/home">Home</a></nav>
      <style>body { color: red; }</style>
      <script>console.log('secret')</script>
      <main><h2>Main Content</h2><p>Body text</p></main>
      <footer>Copyright 2026</footer>
    `;

    const md = converter.convert(html);
    expect(md).toContain('## Main Content');
    expect(md).toContain('Body text');
    expect(md).not.toContain('Skip to content');
    expect(md).not.toContain('Home');
    expect(md).not.toContain('color: red');
    expect(md).not.toContain('console.log');
    expect(md).not.toContain('Copyright 2026');
  });

  it('resolves relative link and image URLs against baseUrl without touching code blocks', () => {
    const html = `
      <main>
        <p><a href="/docs/guide">Guide</a> <a href="#top">Top</a></p>
        <img src="/images/logo.png" alt="Logo" />
        <pre><code>const link = "[rel](/keep-in-code)";</code></pre>
      </main>
    `;

    const md = converter.convert(html, 'https://example.com/blog/post');
    expect(md).toContain('[Guide](https://example.com/docs/guide)');
    expect(md).toContain('[Top](#top)');
    expect(md).toContain('![Logo](https://example.com/images/logo.png)');
    expect(md).toContain('"[rel](/keep-in-code)"');
  });
});
