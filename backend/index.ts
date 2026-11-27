import { join } from 'node:path';
import { createApp } from './app.ts';
import { loadConfig } from './config.ts';
import { openDatabase } from './db.ts';
import { createOllamaChat, createOllamaClient, createOllamaStatus } from './shared/ollama.ts';

const config = loadConfig();

const ai = {
  llm: createOllamaClient(config.ollamaUrl, config.ollamaModel),
  chat: createOllamaChat(config.ollamaUrl, config.ollamaModel),
  aiStatus: createOllamaStatus(config.ollamaUrl, config.ollamaModel),
  model: config.ollamaModel,
};

// After `npm run build`, the server also serves the app, so everything is on one port.
const frontendDir = join(import.meta.dirname, '..', 'frontend', 'dist');

createApp(openDatabase(config.dbPath), ai, { frontendDir }).listen(config.port, () => {
  console.log(`ESPA server on http://localhost:${config.port}`);
});
