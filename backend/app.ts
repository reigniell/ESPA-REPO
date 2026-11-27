import { existsSync } from 'node:fs';
import { join } from 'node:path';
import express from 'express';
import type { Database } from './db.ts';
import type { EvaluationDeps } from './modules/evaluation/service.ts';
import type { AiStatus, ChatClient } from './shared/ollama.ts';
import { handleErrors } from './shared/http.ts';
import { authenticate } from './modules/auth/middleware.ts';
import { authRoutes } from './modules/auth/routes.ts';
import { proposalRoutes } from './modules/proposals/routes.ts';
import { adminRoutes } from './modules/admin/routes.ts';
import { chatRoutes } from './modules/chat/routes.ts';
import { similarityRoutes } from './modules/similarity/routes.ts';
import { notificationRoutes } from './modules/notifications/routes.ts';

/** The AI clients the app uses: the JSON client for evaluation, the streaming chat client, and a readiness check. */
export type AiClients = Omit<EvaluationDeps, 'db'> & { chat: ChatClient; aiStatus: () => Promise<AiStatus> };

/**
 * Builds the Express app with every route mounted, without starting a server.
 * With `frontendDir` (the built React app, frontend/dist), it also serves the app, so everything runs on one port.
 */
export function createApp(db: Database, { chat, aiStatus, ...ai }: AiClients, { frontendDir }: { frontendDir?: string } = {}) {
  const app = express();
  app.use(express.json({ limit: '10mb' }));
  app.use(authenticate(db));

  app.get('/api/health', async (_req, res) => {
    res.json({ ok: true, ai: await aiStatus() });
  });

  app.use('/api/auth', authRoutes(db));
  app.use('/api/proposals', proposalRoutes(db, ai));
  app.use('/api/similarity', similarityRoutes(db));
  app.use('/api/chats', chatRoutes(db, chat));
  app.use('/api/notifications', notificationRoutes(db));
  app.use('/api', adminRoutes(db));
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Not found' });
  });

  if (frontendDir && existsSync(join(frontendDir, 'index.html'))) {
    app.use(express.static(frontendDir));
    // Pages like /student/chat/3 exist only in the React app: send the app and let its router show the page.
    app.get('/{*page}', (_req, res) => {
      res.sendFile(join(frontendDir, 'index.html'));
    });
  }

  app.use(handleErrors);
  return app;
}
