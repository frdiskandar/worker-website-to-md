import { Hono } from 'hono';
import { ConvertWebsiteUseCase } from '@application/use-cases/convert-website';
import { CloudflareFetchClient } from '@infrastructure/http/fetch-client';
import { NodeHtmlMarkdownConverter } from '@infrastructure/converter/node-html-markdown-converter';
import { createConvertHandler } from './handlers/convert';
import { RapidApiEnv, rapidApiMiddleware } from './middleware/rapid-api';

const fetchClient = new CloudflareFetchClient();
const converter = new NodeHtmlMarkdownConverter();
const convertWebsiteUseCase = new ConvertWebsiteUseCase(fetchClient, converter);
const convertHandler = createConvertHandler(convertWebsiteUseCase);

const app = new Hono<{ Bindings: RapidApiEnv }>();

app.get('/', (c) => c.json({ service: 'worker-website-to-md', status: 'ok' }));
app.get('/convert', rapidApiMiddleware, convertHandler);
app.post('/convert', rapidApiMiddleware, convertHandler);

export default app;
