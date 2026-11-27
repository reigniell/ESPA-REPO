// Test helpers only: never imported by app code.
import type { TestContext } from 'node:test';
import type { AddressInfo } from 'node:net';
import type { Express } from 'express';
import { createApp } from '../app.ts';
import { openDatabase, type Database } from '../db.ts';
import type { ChatClient, LlmClient } from './ollama.ts';

/** A minimal HTTP client for tests that remembers the session cookie like a browser. */
export type TestClient = {
  request: (method: string, path: string, body?: unknown) => Promise<{ status: number; body: any }>;
};

/** Starts `app` on a random port for the duration of the test. */
export function serve(t: TestContext, app: Express) {
  const server = app.listen(0);
  t.after(() => server.close());
  return `http://localhost:${(server.address() as AddressInfo).port}`;
}

const NO_LLM: LlmClient = async () => {
  throw new Error('This test did not provide an LLM');
};

const NO_CHAT: ChatClient = async () => {
  throw new Error('This test did not provide a chat model');
};

/** Starts the real ESPA app on an in-memory database, with fake AI clients if the test needs them. */
export function startTestApp(t: TestContext, llm: LlmClient = NO_LLM, chat: ChatClient = NO_CHAT): { db: Database; baseUrl: string; client: () => TestClient } {
  const db = openDatabase(':memory:');
  const baseUrl = serve(t, createApp(db, { llm, chat, aiStatus: async () => 'ready', model: 'test-model' }));
  return { db, baseUrl, client: () => createClient(baseUrl) };
}

/** Creates a client with its own cookie jar (one per simulated browser). */
export function createClient(baseUrl: string): TestClient {
  let cookie = '';
  return {
    async request(method, path, body) {
      const res = await fetch(baseUrl + path, {
        method,
        headers: { 'content-type': 'application/json', cookie },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      const setCookie = res.headers.get('set-cookie');
      if (setCookie) cookie = setCookie.split(';')[0];
      const text = await res.text();
      // JSON responses are parsed; streamed text (chat replies) comes back as a string.
      const json = res.headers.get('content-type')?.includes('application/json');
      return { status: res.status, body: !text ? null : json ? JSON.parse(text) : text };
    },
  };
}
