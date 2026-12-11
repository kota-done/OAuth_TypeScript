export interface AppConfig {
  authority: string;
  cognitoDomain: string;
  clientId: string;
  apiBaseUrl: string;
  apiScope: string;
  redirectUri: string;
  logoutUri: string;
}

export function loadConfig(env: Record<string, unknown>, origin: string): AppConfig {
  function required(key: string): string {
    const value = env[key];
    if (typeof value !== 'string' || !value.trim() || value.includes('REPLACE_ME')) {
      throw new Error(`${key}を.env.localに設定してください。`);
    }
    return value.trim();
  }

  function httpsUrl(key: string): string {
    const value = required(key);
    let url: URL;
    try { url = new URL(value); } catch { throw new Error(`${key}のURL形式が不正です。`); }
    if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash) {
      throw new Error(`${key}には認証情報・クエリを含まないHTTPS URLを指定してください。`);
    }
    return value.replace(/\/+$/, '');
  }

  const authority = httpsUrl('VITE_COGNITO_AUTHORITY');
  const cognitoDomain = httpsUrl('VITE_COGNITO_DOMAIN');
  if (new URL(cognitoDomain).pathname !== '/') {
    throw new Error('VITE_COGNITO_DOMAINにはパスを含めないでください。');
  }
  const apiScope = required('VITE_API_SCOPE');
  if (!/^[A-Za-z0-9._:-]+\/[A-Za-z0-9._:-]+$/.test(apiScope)) {
    throw new Error('VITE_API_SCOPEはリソース識別子/スコープ名の形式で指定してください。');
  }

  return {
    authority,
    cognitoDomain,
    clientId: required('VITE_COGNITO_CLIENT_ID'),
    apiBaseUrl: httpsUrl('VITE_API_BASE_URL'),
    apiScope,
    redirectUri: `${origin}/callback`,
    logoutUri: `${origin}/`,
  };
}
