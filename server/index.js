import 'dotenv/config';
import express from 'express';
import compression from 'compression';
import helmet from 'helmet';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import apiRouter from './routes/api.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.use(helmet());
  app.use(compression());

  app.use('/api', apiRouter);
  app.use('/data', express.static(path.join(__dirname, '../data'), { maxAge: '1h' }));
  app.use(express.static(path.join(__dirname, '../public'), { maxAge: '1h' }));

  app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found' }));
  app.use((_req, res) => res.status(404).sendFile(path.join(__dirname, '../public/index.html')));
  return app;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT) || 3000;
  createApp().listen(port, () => console.log(`ASCII Portrait running on http://localhost:${port}`));
}
