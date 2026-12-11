import { createHash } from 'node:crypto';
import { expect, test, type Page, type Route } from '@playwright/test';

const origin = 'http://localhost:5174';
const accessToken = 'mock-access-token-never-a-real-credential';
const refreshToken = 'mock-refresh-token-never-a-real-credential';
const cors = {
  'access-control-allow-origin': origin,
  'access-control-allow-headers': 'authorization,content-type',
  'access-control-allow-methods': 'GET,POST,OPTIONS',
};

function idToken(nonce: string, expiresIn: number) {
  const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
  return `${encode({ alg: 'RS256', typ: 'JWT' })}.${encode({
    iss: 'https://issuer.example.test/pool', aud: 'test-public-client', sub: 'mock-user',
    iat: Math.floor(Date.now() / 1000), exp: Math.floor(Date.now() / 1000) + expiresIn,
    nonce, email: 'learner@example.test',
  })}.mock-signature`;
}

async function respond(route: Route, body: object, status = 200) {
  await route.fulfill({ status, headers: cors, contentType: 'application/json', body: JSON.stringify(body) });
}

async function beginLogin(page: Page, withScope = true) {
  await page.route('https://auth.example.test/oauth2/authorize**', route => route.fulfill({ body: 'Mock Cognito login' }));
  await page.goto('/');
  const request = page.waitForRequest(r => r.url().startsWith('https://auth.example.test/oauth2/authorize?'));
  await page.getByRole('button', { name: withScope ? 'Cognitoでログイン' : 'スコープなしでログインして比較する', exact: true }).click();
  const url = new URL((await request).url());
  await page.waitForURL('https://auth.example.test/**');
  return url.searchParams;
}

async function finishLogin(page: Page, params: URLSearchParams, options: { wrongNonce?: boolean; expiresIn?: number } = {}) {
  let exchanges = 0;
  await page.route('https://auth.example.test/oauth2/token', async route => {
    exchanges += 1;
    const body = new URLSearchParams(route.request().postData() ?? '');
    expect(body.get('grant_type')).toBe('authorization_code');
    expect(body.get('client_id')).toBe('test-public-client');
    expect(body.has('client_secret')).toBe(false);
    expect(body.get('redirect_uri')).toBe(`${origin}/callback`);
    expect(createHash('sha256').update(body.get('code_verifier')!).digest('base64url')).toBe(params.get('code_challenge'));
    const expiresIn = options.expiresIn ?? 300;
    await respond(route, {
      access_token: accessToken,
      refresh_token: refreshToken,
      id_token: idToken(options.wrongNonce ? 'wrong-nonce' : params.get('nonce')!, expiresIn),
      expires_in: expiresIn,
      token_type: 'Bearer',
      scope: params.get('scope'),
    });
  });
  await page.goto(`/callback?code=mock-single-use-code&state=${encodeURIComponent(params.get('state')!)}`);
  return () => exchanges;
}

test('未ログイン画面とトークンなしの401を確認する', async ({ page }) => {
  await page.route('https://api.example.test/message', async route => {
    expect(route.request().headers().authorization).toBeUndefined();
    await respond(route, { message: 'unauthorized' }, 401);
  });
  await page.goto('/');
  await expect(page.getByText('未ログイン', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: '認証付きで取得' })).toBeDisabled();
  await page.getByRole('button', { name: 'トークンなしで試す' }).click();
  await expect(page.locator('output')).toContainText('HTTP 401');
  await page.screenshot({ path: '.cache/auth-lab-desktop.png', fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByRole('heading', { name: 'メッセージAPI' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({ path: '.cache/auth-lab-mobile.png', fullPage: true });
});

test('PKCE・nonce・コード交換・Bearer送信とメモリ保持を確認する', async ({ page }) => {
  const params = await beginLogin(page);
  expect(params.get('response_type')).toBe('code');
  expect(params.get('code_challenge_method')).toBe('S256');
  expect(params.get('code_challenge')).toMatch(/^[A-Za-z0-9_-]{43}$/);
  expect(params.get('state')).toBeTruthy();
  expect(params.get('nonce')).toBeTruthy();
  const count = await finishLogin(page, params);
  await expect(page.getByText('ログイン済み', { exact: true })).toBeVisible();
  expect(count()).toBe(1);
  expect(page.url()).toBe(`${origin}/`);
  await page.route('https://api.example.test/message', async route => {
    if (route.request().method() === 'OPTIONS') { await respond(route, {}); return; }
    expect(route.request().headers().authorization).toBe(`Bearer ${accessToken}`);
    expect(route.request().url()).not.toContain(accessToken);
    await respond(route, { message: 'mock authenticated message' });
  });
  await page.getByRole('button', { name: '認証付きで取得' }).click();
  await expect(page.locator('output')).toContainText('HTTP 200');
  const stored = await page.evaluate(() => JSON.stringify({ local: { ...localStorage }, session: { ...sessionStorage } }));
  expect(stored).not.toContain(accessToken);
  expect(stored).not.toContain(refreshToken);
  expect(stored).not.toContain('id_token');
  await page.reload();
  await expect(page.getByText('未ログイン', { exact: true })).toBeVisible();
});

test('不一致stateではコードを交換せずURLからコードを除く', async ({ page }) => {
  let exchanges = 0;
  await page.route('https://auth.example.test/oauth2/token', async route => { exchanges += 1; await respond(route, {}); });
  await beginLogin(page);
  await page.goto('/callback?code=mock-code&state=unknown-state');
  await expect(page.locator('p[role="status"]')).toContainText('認証の確認に失敗');
  expect(exchanges).toBe(0);
  expect(page.url()).toBe(`${origin}/`);
  await expect(page.getByRole('button', { name: '認証付きで取得' })).toBeDisabled();
});

test('不一致nonceを拒否しログイン状態にしない', async ({ page }) => {
  const params = await beginLogin(page);
  await finishLogin(page, params, { wrongNonce: true });
  await expect(page.locator('p[role="status"]')).toContainText('認証の確認に失敗');
  await expect(page.getByText('未ログイン', { exact: true })).toBeVisible();
});

test('スコープなしのログインと403を比較できる', async ({ page }) => {
  const params = await beginLogin(page, false);
  expect(params.get('scope')).toBe('openid email');
  await finishLogin(page, params);
  await expect(page.getByText('ログイン済み', { exact: true })).toBeVisible();
  await page.route('https://api.example.test/message', async route => {
    await respond(route, {}, route.request().method() === 'OPTIONS' ? 200 : 403);
  });
  await page.getByRole('button', { name: '認証付きで取得' }).click();
  await expect(page.locator('output')).toContainText('HTTP 403');
});

test('期限切れ後はメッセージとログイン状態を破棄する', async ({ page }) => {
  await page.clock.install();
  const params = await beginLogin(page);
  await finishLogin(page, params, { expiresIn: 60 });
  await expect(page.getByText('ログイン済み', { exact: true })).toBeVisible();
  await page.clock.fastForward(65_000);
  await expect(page.getByText('未ログイン', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: '認証付きで取得' })).toBeDisabled();
});

test('ログアウト先にトークンを含めずCognitoセッションを終了する', async ({ page }) => {
  const params = await beginLogin(page);
  await finishLogin(page, params);
  await expect(page.getByText('ログイン済み', { exact: true })).toBeVisible();
  await page.route('https://auth.example.test/logout**', async route => {
    const url = new URL(route.request().url());
    expect([...url.searchParams.keys()].sort()).toEqual(['client_id', 'logout_uri']);
    expect(url.searchParams.get('logout_uri')).toBe(`${origin}/`);
    await route.fulfill({ status: 302, headers: { location: `${origin}/` } });
  });
  await page.getByRole('button', { name: 'ログアウト', exact: true }).click();
  await expect(page.getByText('未ログイン', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: '認証付きで取得' })).toBeDisabled();
});
