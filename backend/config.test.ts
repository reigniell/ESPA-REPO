import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { loadConfig } from './config.ts';

test('a blank setting uses its default, like a missing one', () => {
  // As a blank line in .env (PORT=) reads. loadEnvFile never overrides a variable already set, so a real .env can't interfere.
  for (const name of ['PORT', 'DB_PATH', 'OLLAMA_URL', 'OLLAMA_MODEL']) process.env[name] = '';

  assert.deepEqual(loadConfig(), {
    port: 5000,
    dbPath: join(import.meta.dirname, 'espa.db'),
    ollamaUrl: 'http://localhost:11434',
    ollamaModel: 'qwen3.5:9b',
  });
});
