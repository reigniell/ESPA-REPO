import { join } from 'node:path';

/** Settings read from the environment (and the optional .env file at the repo root). */
export type Config = { port: number; dbPath: string; ollamaUrl: string; ollamaModel: string };

/** Loads .env (if present) and returns the settings, with defaults for local development. */
export function loadConfig(): Config {
  // Paths are anchored to this folder so commands run from the repo root and from backend/
  // use the same .env and database.
  try {
    process.loadEnvFile(join(import.meta.dirname, '..', '.env'));
  } catch {}

  // `||`, not `??`: a blank line in .env (PORT=) reads as "", and means "use the default" too.
  return {
    port: Number(process.env.PORT || 5000),
    dbPath: process.env.DB_PATH || join(import.meta.dirname, 'espa.db'),
    ollamaUrl: process.env.OLLAMA_URL || 'http://localhost:11434',
    ollamaModel: process.env.OLLAMA_MODEL || 'qwen3.5:9b',
  };
}
