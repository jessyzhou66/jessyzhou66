import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import cookieParser from 'cookie-parser';
import { config } from './config.js';
import { getDb } from './db/index.js';
import { attachSession } from './middlewares/session.js';
import { requestLog, errorHandler, notFound } from './middlewares/errorHandler.js';
import { mode as llmMode } from './llm/gateway.js';
import authRoutes from './routes/auth.js';
import subjectRoutes from './routes/subjects.js';
import tutorRoutes from './routes/tutor.js';
import quizRoutes from './routes/quiz.js';
import wrongbookRoutes from './routes/wrongbook.js';
import progressRoutes from './routes/progress.js';
import parentRoutes from './routes/parent.js';
import rewardRoutes from './routes/rewards.js';
import mediaRoutes from './routes/media.js';
import dataRoutes from './routes/data.js';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true }));
  app.use(cookieParser());
  app.use(attachSession);
  if (process.env.NODE_ENV !== 'test') app.use(requestLog);

  app.get('/api/health', (req, res) => {
    let db = 'ok';
    try {
      getDb().prepare('SELECT 1').get();
    } catch {
      db = 'error';
    }
    res.json({ code: 0, data: { ok: true, db, llm: llmMode() }, error: null });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/subjects', subjectRoutes);
  app.use('/api/tutor', tutorRoutes);
  app.use('/api/quiz', quizRoutes);
  app.use('/api', wrongbookRoutes);
  app.use('/api/progress', progressRoutes);
  app.use('/api/parent', parentRoutes);
  app.use('/api/rewards', rewardRoutes);
  app.use('/api/media', mediaRoutes);
  app.use('/api/data', dataRoutes);

  if (fs.existsSync(config.webDist)) {
    app.use(express.static(config.webDist));
  }
  app.use((req, res, next) => {
    if (req.method === 'GET' && !req.path.startsWith('/api')) {
      const indexPath = path.join(config.webDist, 'index.html');
      if (fs.existsSync(indexPath)) return res.sendFile(indexPath);
    }
    next();
  });

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
