import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test, type TestContext } from 'node:test';
import { InMemoryWebStorage } from 'oidc-client-ts';
import { createAuth } from '../../../web/src/auth.ts';
import type { AppConfig } from '../../../web/src/config.ts';

const config: AppConfig = {
  authority: 'https://issuer.example.test/pool',
  cognitoDomain: 'https://auth.example.test',
  clientId: 'test-public-client',
  apiBaseUrl: 'https://api.example.test',
  apiScope: 'message-api/read',
  redirectUri: 'http://localhost:5173/callback',
  logoutUri: 'http://localhost:5173/',
};

// OSのブラウザ起動が不要なSDK境界のテストです。実ブラウザの代替完了とは扱いません。
function harness(t: TestContext) {
  const events = new EventTarget();
  const location = {
    href: config.logoutUri,
    get pathname() { return new URL(this.href).pathname; },
    get origin() { return new URL(this.href).origin; },
    assign(url: string) {
      this.href = url;
      events.dispatchEvent(new Event('pageshow'));
    },
  };
  const storage = new InMemoryWebStorage();
  const fake = {
    location,
    crypto: globalThis.crypto,
    sessionStorage: storage,
    addEventListener: events.addEventListener.bind(events),
    history: { replaceState: (_state: unknown, _title: string, url: string) => { location.href = new URL(url, config.logoutUri).href; } },
  };
  Object.assign(fake, { self: fake, top: fake });
  const original = Object.getOwnPropertyDescriptor(globalThis, 'window');
  Object.defineProperty(globalThis, 'window', { value: fake, configurable: true });
  const auth = createAuth(config);
  t.after(async () => {
    await auth.manager.removeUser();
    if (original) Object.defineProperty(globalThis, 'window', original);
    else Reflect.deleteProperty(globalThis, 'window');
  });

  function callback(state: string) {
    location.href = `${config.redirectUri}?code=mock-code&state=${encodeURIComponent(state)}`;
  }

  function tokenEndpoint(nonce: string) {
    const expectedChallenge = new URL(location.href).searchParams.get('code_challenge');
    let exchanges = 0;
    t.mock.method(globalThis, 'fetch', async (url: string, options: RequestInit) => {
      assert.equal(url, `${config.cognitoDomain}/oauth2/token`);
      const body = new URLSearchParams(String(options.body));
      const params = new URL(location.href).searchParams;
      // initializeが履歴を除去する前に取得した要求パラメーターでPKCEを照合します。
      assert.equal(body.get('grant_type'), 'authorization_code');
      assert.equal(body.get('client_id'), config.clientId);
      assert.equal(body.get('redirect_uri'), config.redirectUri);
      assert.equal(body.has('client_secret'), false);
      assert.equal(createHash('sha256').update(body.get('code_verifier')!).digest('base64url'), expectedChallenge);
      assert.equal(params.has('code'), false);
      const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
      const idToken = `${encode({ alg: 'RS256' })}.${encode({ sub: 'mock-user', iss: config.authority, aud: config.clientId, nonce, exp: Math.floor(Date.now() / 1000) + 300 })}.mock-signature`;
      exchanges += 1;
      return Response.json({
        token_type: 'Bearer', access_token: 'mock-access', refresh_token: 'mock-refresh',
        id_token: idToken, expires_in: 300, scope: 'openid email message-api/read',
      });
    });
    return () => exchanges;
  }

  return { auth, location, storage, callback, tokenEndpoint };
}

test('SDKがPKCE・state・nonceを生成しコードを一度だけ交換する', async (t) => {
  const h = harness(t);
  await h.auth.login();
  const params = new URL(h.location.href).searchParams;
  assert.equal(params.get('response_type'), 'code');
  assert.equal(params.get('code_challenge_method'), 'S256');
  assert.ok(params.get('nonce'));
  const state = JSON.parse(h.storage.getItem(h.storage.key(0)!));
  assert.equal(createHash('sha256').update(state.code_verifier).digest('base64url'), params.get('code_challenge'));
  const count = h.tokenEndpoint(params.get('nonce')!);
  h.callback(params.get('state')!);
  const initialization = h.auth.initialize();
  assert.equal(h.auth.initialize(), initialization);
  await initialization;
  assert.equal(count(), 1);
  assert.equal(h.location.href, config.logoutUri);
  assert.equal((await h.auth.manager.getUser())?.access_token, 'mock-access');
  assert.equal(h.storage.length, 0);
  assert.equal(await createAuth(config).manager.getUser(), null);
});

test('不一致stateではトークン交換を実行しない', async (t) => {
  const h = harness(t);
  await h.auth.login();
  const params = new URL(h.location.href).searchParams;
  const count = h.tokenEndpoint(params.get('nonce')!);
  h.callback('unknown-state');
  await assert.rejects(h.auth.initialize());
  assert.equal(count(), 0);
  assert.equal(await h.auth.manager.getUser(), null);
  assert.equal(h.location.href, config.logoutUri);
});

test('不一致nonceではトークンをユーザー情報として保存しない', async (t) => {
  const h = harness(t);
  await h.auth.login();
  const params = new URL(h.location.href).searchParams;
  const count = h.tokenEndpoint('wrong-nonce');
  h.callback(params.get('state')!);
  await assert.rejects(h.auth.initialize(), /nonce/);
  assert.equal(count(), 1);
  assert.equal(await h.auth.manager.getUser(), null);
  assert.equal(h.storage.length, 0);
});

test('拒否確認用のログインではAPIスコープを要求しない', async (t) => {
  const h = harness(t);
  await h.auth.login(false);
  assert.equal(new URL(h.location.href).searchParams.get('scope'), 'openid email');
});

test('ログアウトはトークンを破棄し公開パラメーターだけをCognitoへ渡す', async (t) => {
  const h = harness(t);
  await h.auth.login();
  const params = new URL(h.location.href).searchParams;
  h.tokenEndpoint(params.get('nonce')!);
  h.callback(params.get('state')!);
  await h.auth.initialize();
  assert.ok(await h.auth.manager.getUser());
  await h.auth.logout();
  assert.equal(await h.auth.manager.getUser(), null);
  const url = new URL(h.location.href);
  assert.equal(url.origin, config.cognitoDomain);
  assert.equal(url.pathname, '/logout');
  assert.deepEqual([...url.searchParams.keys()].sort(), ['client_id', 'logout_uri']);
  assert.equal(url.searchParams.get('logout_uri'), config.logoutUri);
});
