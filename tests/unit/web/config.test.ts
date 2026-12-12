import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadConfig } from '../../../web/src/config.ts';

const env = {
  VITE_COGNITO_AUTHORITY: 'https://issuer.example.test/pool',
  VITE_COGNITO_DOMAIN: 'https://auth.example.test/',
  VITE_COGNITO_CLIENT_ID: 'public-client',
  VITE_API_BASE_URL: 'https://api.example.test/',
  VITE_API_SCOPE: 'message-api/read',
};

test('公開設定を読み込みコールバックURLを組み立てる', () => {
  const config = loadConfig(env, 'http://localhost:5173');
  assert.equal(config.redirectUri, 'http://localhost:5173/callback');
  assert.equal(config.logoutUri, 'http://localhost:5173/');
  assert.equal(config.apiBaseUrl, 'https://api.example.test');
  assert.equal(config.cognitoDomain, 'https://auth.example.test');
});

test('設定不足とダミー値を拒否する', () => {
  for (const value of ['', undefined, 'REPLACE_ME']) {
    assert.throws(() => loadConfig({ ...env, VITE_COGNITO_CLIENT_ID: value }, 'http://localhost:5173'), /VITE_COGNITO_CLIENT_ID/);
  }
});

test('HTTP接続先・資格情報入りURL・クエリ・フラグメントを拒否する', () => {
  for (const value of ['http://api.example.test', 'https://user:password@api.example.test', 'https://api.example.test?x=1', 'https://api.example.test/#x']) {
    assert.throws(() => loadConfig({ ...env, VITE_API_BASE_URL: value }, 'http://localhost:5173'), /VITE_API_BASE_URL/);
  }
});

test('不正なドメインと複数スコープの混入を拒否する', () => {
  assert.throws(() => loadConfig({ ...env, VITE_COGNITO_DOMAIN: 'https://auth.example.test/oauth2' }, 'http://localhost:5173'));
  assert.throws(() => loadConfig({ ...env, VITE_API_SCOPE: 'message-api/read admin' }, 'http://localhost:5173'));
});
