import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import express from 'express';
import { HttpError, handleErrors, requireInteger, requireString } from './http.ts';

async function startApp(t: test.TestContext) {
  const app = express();
  app.use(express.json());
  app.post('/known', () => {
    throw new HttpError(404, 'Not here');
  });
  app.post('/async', async () => {
    throw new HttpError(409, 'Async failure');
  });
  app.post('/unknown', () => {
    throw new Error('boom');
  });
  app.use(handleErrors);

  const server = app.listen(0);
  t.after(() => server.close());
  const { port } = server.address() as AddressInfo;
  return (path: string, body = '{}') =>
    fetch(`http://localhost:${port}${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body });
}

test('an HttpError becomes its status and message', async (t) => {
  const post = await startApp(t);
  const res = await post('/known');
  assert.equal(res.status, 404);
  assert.deepEqual(await res.json(), { error: 'Not here' });
});

test('errors thrown in async handlers are caught', async (t) => {
  const post = await startApp(t);
  assert.equal((await post('/async')).status, 409);
});

test('unexpected errors become a 500 without leaking details', async (t) => {
  t.mock.method(console, 'error', () => {});
  const post = await startApp(t);
  const res = await post('/unknown');
  assert.equal(res.status, 500);
  assert.doesNotMatch(JSON.stringify(await res.json()), /boom/);
});

test('malformed JSON becomes a 400', async (t) => {
  const post = await startApp(t);
  assert.equal((await post('/known', '{not json')).status, 400);
});

test('requireString trims valid text and rejects missing, blank or non-text values', () => {
  assert.equal(requireString({ name: '  Ana ' }, 'name'), 'Ana');
  for (const body of [{}, { name: '   ' }, { name: 5 }, null]) {
    assert.throws(() => requireString(body, 'name'), (e: HttpError) => e.status === 400);
  }
});

test('requireInteger accepts whole numbers in range only', () => {
  assert.equal(requireInteger({ score: 0 }, 'score', 0, 100), 0);
  assert.equal(requireInteger({ score: 100 }, 'score', 0, 100), 100);
  for (const score of [-1, 101, 85.5, '85', undefined]) {
    assert.throws(() => requireInteger({ score }, 'score', 0, 100), (e: HttpError) => e.status === 400);
  }
});
