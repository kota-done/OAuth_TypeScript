import assert from 'node:assert/strict';
import { afterEach, beforeEach, test } from 'node:test';
import { handler, type MessageEvent } from '../../../api/src/handler.ts';

const previousScope = process.env.REQUIRED_SCOPE;

beforeEach(() => {
  process.env.REQUIRED_SCOPE = 'message-api/read';
});

afterEach(() => {
  if (previousScope === undefined) delete process.env.REQUIRED_SCOPE;
  else process.env.REQUIRED_SCOPE = previousScope;
});

function authenticatedEvent(): MessageEvent {
  return {
    requestContext: {
      http: { method: 'GET', path: '/message' },
      authorizer: {
        jwt: {
          claims: { token_use: 'access', sub: 'test-user' },
          scopes: ['openid', 'message-api/read'],
        },
      },
    },
  };
}

test('必要スコープを持つアクセストークンでメッセージを返す', async () => {
  const result = await handler(authenticatedEvent());
  assert.equal(result.statusCode, 200);
  assert.equal(typeof JSON.parse(result.body).message, 'string');
  assert.equal(result.headers['cache-control'], 'no-store');
  assert.equal(result.body.includes('test-user'), false);
});

test('JWTオーソライザー情報がない場合は拒否する', async () => {
  const event = authenticatedEvent();
  delete event.requestContext.authorizer;
  assert.equal((await handler(event)).statusCode, 401);
});

test('IDトークンはAPIへのアクセスに使えない', async () => {
  const event = authenticatedEvent();
  event.requestContext.authorizer!.jwt!.claims!.token_use = 'id';
  assert.equal((await handler(event)).statusCode, 401);
});

test('ユーザー識別子がない場合は拒否する', async () => {
  const event = authenticatedEvent();
  delete event.requestContext.authorizer!.jwt!.claims!.sub;
  assert.equal((await handler(event)).statusCode, 401);
});

test('必要スコープがない場合は拒否する', async () => {
  const event = authenticatedEvent();
  event.requestContext.authorizer!.jwt!.scopes = ['openid'];
  assert.equal((await handler(event)).statusCode, 403);
});

test('スコープの部分一致では許可しない', async () => {
  const event = authenticatedEvent();
  event.requestContext.authorizer!.jwt!.scopes = ['message-api/read-all'];
  assert.equal((await handler(event)).statusCode, 403);
});

test('サーバーのスコープ設定不足時は許可しない', async () => {
  delete process.env.REQUIRED_SCOPE;
  assert.equal((await handler(authenticatedEvent())).statusCode, 500);
});

test('対象外のパス・メソッドではメッセージを返さない', async () => {
  for (const http of [{ method: 'POST', path: '/message' }, { method: 'GET', path: '/other' }]) {
    const event = authenticatedEvent();
    event.requestContext.http = http;
    assert.equal((await handler(event)).statusCode, 404);
  }
});
