import { Router, type Request } from 'express';
import type { Database } from '../../db.ts';
import { HttpError, requireString } from '../../shared/http.ts';
import type { ChatClient } from '../../shared/ollama.ts';
import { currentUser, requireRole } from '../auth/middleware.ts';
import { PERSONAS } from './types.ts';
import { createChat, deleteChat, getChat, isPersona, listChats, MAX_MESSAGE_LENGTH, sendMessage } from './service.ts';

function chatId(req: Request): number {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) throw new HttpError(404, 'Chat not found');
  return id;
}

/** Routes under /api/chats. Students only: chats are private, so faculty and admins get 403. */
export function chatRoutes(db: Database, chatClient: ChatClient): Router {
  const router = Router();
  router.use(requireRole('student'));

  router.get('/', (req, res) => {
    res.json({ chats: listChats(db, currentUser(req)) });
  });

  router.post('/', (req, res) => {
    const proposalId = req.body?.proposalId ?? null;
    if (proposalId !== null && !Number.isInteger(proposalId)) throw new HttpError(400, '"proposalId" must be a proposal id');
    const { chat, created } = createChat(db, currentUser(req), proposalId);
    res.status(created ? 201 : 200).json({ chat });
  });

  router.get('/:id', (req, res) => {
    res.json({ chat: getChat(db, currentUser(req), chatId(req)) });
  });

  router.delete('/:id', (req, res) => {
    deleteChat(db, currentUser(req), chatId(req));
    res.status(204).end();
  });

  // Streams the reply as plain text while it is generated (20-60 s on a CPU), then saves it.
  // Errors before the first word are normal JSON errors; the status is sent with the first word.
  router.post('/:id/messages', async (req, res) => {
    const persona = req.body?.persona;
    if (!isPersona(persona)) throw new HttpError(400, `"persona" must be one of: ${PERSONAS.map((p) => p.id).join(', ')}`);
    const content = requireString(req.body, 'content');
    if (content.length > MAX_MESSAGE_LENGTH) throw new HttpError(400, `Messages can be at most ${MAX_MESSAGE_LENGTH} characters`);

    await sendMessage(db, chatClient, currentUser(req), chatId(req), persona, content, (token) => {
      if (!res.headersSent) res.status(200).type('text/plain; charset=utf-8');
      // The student may have left the page; the reply is still saved.
      if (!res.destroyed) res.write(token);
    });
    if (!res.headersSent) res.status(200).type('text/plain; charset=utf-8');
    res.end();
  });

  return router;
}
