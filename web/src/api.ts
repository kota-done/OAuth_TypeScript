export class ApiError extends Error {
  constructor(public readonly status: number) {
    const explanation = status === 401 ? '認証情報がないか、期限切れです。'
      : status === 403 ? 'APIに必要なスコープがありません。'
        : 'APIの呼び出しに失敗しました。';
    super(`HTTP ${status}：${explanation}`);
  }
}

export async function fetchMessage(apiBaseUrl: string, accessToken?: string): Promise<string> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
  const result = await fetch(`${apiBaseUrl}/message`, {
    method: 'GET',
    headers,
    credentials: 'omit',
    cache: 'no-store',
    redirect: 'error',
    signal: AbortSignal.timeout(10_000),
  });
  if (!result.ok) throw new ApiError(result.status);
  const body: unknown = await result.json();
  if (!body || typeof body !== 'object' || !('message' in body) || typeof body.message !== 'string') {
    throw new Error('APIレスポンスの形式が不正です。');
  }
  return body.message;
}
