import { InMemoryWebStorage, UserManager, WebStorageStateStore } from 'oidc-client-ts';
import type { AppConfig } from './config';

export function createAuth(config: AppConfig) {
  const manager = new UserManager({
    authority: config.authority,
    client_id: config.clientId,
    redirect_uri: config.redirectUri,
    response_type: 'code',
    scope: `openid email ${config.apiScope}`,
    // トークンはページのメモリだけに保持。認証往復用のstate/PKCEはタブ内で保持します。
    userStore: new WebStorageStateStore({ store: new InMemoryWebStorage() }),
    stateStore: new WebStorageStateStore({ store: window.sessionStorage }),
    automaticSilentRenew: false,
    monitorSession: false,
    loadUserInfo: false,
    requestTimeoutInSeconds: 15,
    staleStateAgeInSeconds: 600,
    metadata: {
      issuer: config.authority,
      authorization_endpoint: `${config.cognitoDomain}/oauth2/authorize`,
      token_endpoint: `${config.cognitoDomain}/oauth2/token`,
      jwks_uri: `${config.authority}/.well-known/jwks.json`,
    },
  });

  // React StrictModeでも認可コードを二重に交換しないよう、初期化を共有します。
  let initialization: Promise<void> | undefined;
  function initialize(): Promise<void> {
    initialization ??= (async () => {
      if (window.location.pathname === '/callback') {
        const callbackUrl = window.location.href;
        // 認可コード・state・Cognitoのエラー文をアドレスバーに残しません。
        window.history.replaceState({}, '', '/');
        await manager.signinRedirectCallback(callbackUrl);
      }
      await manager.clearStaleState();
    })();
    return initialization;
  }

  async function login(withScope = true) {
    await manager.removeUser();
    await manager.clearStaleState();
    await manager.signinRedirect({
      scope: withScope ? `openid email ${config.apiScope}` : 'openid email',
      nonce: window.crypto.randomUUID(),
    });
  }

  async function logout() {
    await manager.removeUser();
    const url = new URL('/logout', config.cognitoDomain);
    url.searchParams.set('client_id', config.clientId);
    url.searchParams.set('logout_uri', config.logoutUri);
    window.location.assign(url.href);
  }

  return { manager, initialize, login, logout };
}

export type Auth = ReturnType<typeof createAuth>;
