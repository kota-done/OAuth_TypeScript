/** API Gateway HTTP API の JWT オーソライザーが渡す情報のみを使用します。 */
export interface MessageEvent {
  requestContext: {
    http: { method: string; path: string };
    authorizer?: {
      jwt?: {
        claims?: Record<string, unknown>;
        scopes?: string[];
      };
    };
  };
}

function response(statusCode: number, body: Record<string, string>) {
  return {
    statusCode,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
    },
    body: JSON.stringify(body),
  };
}

export async function handler(event: MessageEvent) {
  const { http, authorizer } = event.requestContext;
  if (http.method !== 'GET' || http.path !== '/message') {
    return response(404, { error: 'not_found' });
  }

  // 署名・発行者・宛先・期限の検証は API Gateway に担当させます。
  // Lambda の直接呼び出し権限を一般ユーザーへ付与してはいけません。
  const jwt = authorizer?.jwt;
  if (jwt?.claims?.token_use !== 'access' || !jwt.claims.sub) {
    return response(401, { error: 'unauthorized' });
  }

  const requiredScope = process.env.REQUIRED_SCOPE;
  if (!requiredScope) {
    return response(500, { error: 'server_configuration_error' });
  }

  if (!jwt.scopes?.includes(requiredScope)) {
    return response(403, { error: 'insufficient_scope' });
  }

  return response(200, { message: '認証済みのユーザーだけが取得できるメッセージです。' });
}
