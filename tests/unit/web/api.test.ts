import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ApiError, fetchMessage } from '../../../web/src/api.ts';

test('アクセストークンをAuthorizationヘッダーにだけ付ける', async (t) => {
  t.mock.method(globalThis, 'fetch', async (url: string, options: RequestInit) => {
    assert.equal(url, 'https://api.example.test/message');
    assert.deepEqual(options.headers, { Accept: 'application/json', Authorization: 'Bearer test-access' });
    assert.equal(options.credentials, 'omit');
    assert.equal(options.redirect, 'error');
    return Response.json({ message: 'hello' });
  });
  assert.equal(await fetchMessage('https://api.example.test', 'test-access'), 'hello');
});

test('トークンなしの試行にはAuthorizationを付けない', async (t) => {
  t.mock.method(globalThis, 'fetch', async (_url: string, options: RequestInit) => {
    assert.deepEqual(options.headers, { Accept: 'application/json' });
    return new Response(null, { status: 401 });
  });
  await assert.rejects(fetchMessage('https://api.example.test'), (e: unknown) => e instanceof ApiError && e.status === 401);
});

test('拒否応答の本文を画面向け例外へ転記しない', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => new Response('do-not-display-response-body', { status: 403 }));
  await assert.rejects(fetchMessage('https://api.example.test', 'test-access'), (e: unknown) => {
    assert.ok(e instanceof ApiError);
    assert.equal(e.status, 403);
    assert.equal(e.message.includes('do-not-display'), false);
    return true;
  });
});

test('200でもレスポンス形式が異なる場合は拒否する', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => Response.json({ message: 123 }));
  await assert.rejects(fetchMessage('https://api.example.test'), /形式が不正/);
});
