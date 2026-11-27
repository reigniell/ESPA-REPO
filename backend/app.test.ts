import { test, type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApp, type AiClients } from './app.ts';
import { openDatabase } from './db.ts';
import { serve } from './shared/testing.ts';

const AI: AiClients = { llm: async () => '', chat: async () => '', aiStatus: async () => 'ready', model: 'test' };

/** A stand-in for frontend/dist: an index.html and one asset. */
function fakeBuild(): string {
  const dir = mkdtempSync(join(tmpdir(), 'espa-dist-'));
  writeFileSync(join(dir, 'index.html'), '<!doctype html><div id="root"></div>');
  mkdirSync(join(dir, 'assets'));
  writeFileSync(join(dir, 'assets', 'app.js'), 'console.log("app")');
  return dir;
}

function start(t: TestContext, ai: AiClients = AI, frontendDir?: string) {
  return serve(t, createApp(openDatabase(':memory:'), ai, { frontendDir }));
}

test('GET /api/health reports whether the AI model is ready', async (t) => {
  assert.deepEqual(await (await fetch(`${start(t)}/api/health`)).json(), { ok: true, ai: 'ready' });

  const down = start(t, { ...AI, aiStatus: async () => 'unreachable' });
  assert.deepEqual(await (await fetch(`${down}/api/health`)).json(), { ok: true, ai: 'unreachable' });
});

test('with a frontend build, the server serves the app and its assets on the same port', async (t) => {
  const base = start(t, AI, fakeBuild());

  const page = await fetch(`${base}/`);
  assert.match(page.headers.get('content-type') ?? '', /html/);
  assert.match(await page.text(), /id="root"/);
  assert.equal(await (await fetch(`${base}/assets/app.js`)).text(), 'console.log("app")');
});

test('refreshing on a deep link loads the app, not a 404', async (t) => {
  const base = start(t, AI, fakeBuild());
  for (const path of ['/student/chat/3', '/faculty/proposals/12', '/admin/data']) {
    const res = await fetch(base + path);
    assert.equal(res.status, 200, path);
    assert.match(await res.text(), /id="root"/, path);
  }
});

test('unknown API paths get a JSON 404, never the app', async (t) => {
  const base = start(t, AI, fakeBuild());
  const res = await fetch(`${base}/api/nope`);
  assert.equal(res.status, 404);
  assert.deepEqual(await res.json(), { error: 'Not found' });
});

test('without a frontend build (development), only the API is served', async (t) => {
  const base = start(t);
  assert.equal((await fetch(`${base}/student`)).status, 404);
  assert.equal((await fetch(`${base}/api/health`)).status, 200);
});
