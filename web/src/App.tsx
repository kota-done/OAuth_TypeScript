import { useEffect, useRef, useState } from 'react';
import type { User } from 'oidc-client-ts';
import type { Auth } from './auth';
import type { AppConfig } from './config';
import { ApiError, fetchMessage } from './api';

export function App({ auth, config }: { auth: Auth; config: AppConfig }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('認証状態を確認しています。');
  const [result, setResult] = useState('まだAPIを呼び出していません。');
  // ログアウト・失効後に古いAPI応答が画面へ戻ることを防ぎます。
  const sessionVersion = useRef(0);

  useEffect(() => {
    let active = true;
    const expired = () => {
      sessionVersion.current += 1;
      setUser(null);
      setResult('セッションが期限切れになりました。');
      setNotice('再度ログインしてください。');
      void auth.manager.removeUser();
    };
    auth.manager.events.addAccessTokenExpired(expired);
    void auth.initialize().then(async () => {
      const current = await auth.manager.getUser();
      if (!active) return;
      setUser(current && !current.expired ? current : null);
      setNotice(current && !current.expired ? 'ログインしました。APIへ進めます。' : 'ログインして認証の流れを試してください。');
    }).catch(() => {
      // SDKの例外にはコードやURLが含まれうるため、そのまま表示しません。
      if (active) setNotice('認証の確認に失敗しました。ログインからやり直してください。');
    }).finally(() => { if (active) setReady(true); });
    return () => {
      active = false;
      auth.manager.events.removeAccessTokenExpired(expired);
    };
  }, [auth]);

  async function login(withScope: boolean) {
    sessionVersion.current += 1;
    setUser(null);
    setResult('まだAPIを呼び出していません。');
    setBusy(true);
    try { await auth.login(withScope); }
    catch { setNotice('ログインを開始できませんでした。設定と接続を確認してください。'); }
    finally { setBusy(false); }
  }

  async function logout() {
    sessionVersion.current += 1;
    setUser(null);
    setResult('ログアウトしました。');
    setBusy(true);
    try { await auth.logout(); }
    catch { setNotice('アプリの状態を削除しました。Cognitoのログアウトは再度お試しください。'); }
    finally { setBusy(false); }
  }

  async function callApi(anonymous: boolean) {
    const version = sessionVersion.current;
    setBusy(true);
    try {
      const current = await auth.manager.getUser();
      if (!anonymous && (!current || current.expired)) {
        setUser(null);
        setResult('先にログインしてください。');
        return;
      }
      const message = await fetchMessage(config.apiBaseUrl, anonymous ? undefined : current!.access_token);
      if (version === sessionVersion.current) setResult(`HTTP 200：${message}`);
    } catch (error) {
      if (version === sessionVersion.current) {
        setResult(error instanceof ApiError ? error.message : '通信に失敗しました。APIのURL・CORS・接続を確認してください。');
      }
    } finally { setBusy(false); }
  }

  const disabled = !ready || busy;
  return (
    <main>
      <header><span className="eyebrow">COGNITO AUTH LAB</span><h1>認証の先へ、<br />ひとつずつ。</h1><p>ログインからAPIの認可まで。情報が渡る場所と、拒否される条件を確かめます。</p></header>
      <section className="flow" aria-label="認証情報の流れ">
        <div><b>01</b><strong>画面 → Cognito</strong><span>state・nonce・PKCE challenge</span></div>
        <div><b>02</b><strong>Cognito → 画面</strong><span>認可コードをトークンへ交換</span></div>
        <div><b>03</b><strong>画面 → API</strong><span>アクセストークンをBearerで送信</span></div>
        <div><b>04</b><strong>API → Lambda</strong><span>JWT・スコープの検証後に実行</span></div>
      </section>
      <div className="panels">
        <section className="panel"><div className="panel-heading"><h2>ログイン状態</h2><span className={`badge ${user ? 'signed-in' : ''}`}>{user ? 'ログイン済み' : '未ログイン'}</span></div>
          <p role="status">{notice}</p>
          <dl><dt>保持する場所</dt><dd>ページのメモリ（再読込で破棄）</dd><dt>APIスコープ</dt><dd>{user?.scope?.split(' ').includes(config.apiScope) ? 'あり' : 'なし'}</dd><dt>有効期限</dt><dd>{user?.expires_at ? new Date(user.expires_at * 1000).toLocaleTimeString('ja-JP') : '—'}</dd></dl>
          <div className="actions"><button disabled={disabled} onClick={() => void login(true)}>Cognitoでログイン</button><button className="secondary" disabled={disabled || !user} onClick={() => void logout()}>ログアウト</button></div>
          <button className="text-button" disabled={disabled} onClick={() => void login(false)}>スコープなしでログインして比較する</button>
        </section>
        <section className="panel"><div className="panel-heading"><h2>メッセージAPI</h2><span className="method">GET /message</span></div>
          <p>アクセストークンの有無と、APIを使う権限の違いを確認します。</p>
          <div className="actions"><button disabled={disabled || !user} onClick={() => void callApi(false)}>認証付きで取得</button><button className="secondary" disabled={disabled} onClick={() => void callApi(true)}>トークンなしで試す</button></div>
          <output aria-live="polite">{result}</output>
          <p className="hint">通常は200、トークンなしは401、必要スコープなしは403になります。</p>
        </section>
      </div>
      <aside><strong>トークンの役割</strong><p>IDトークンはログインしたユーザーの情報、アクセストークンはAPIを使うための証明です。トークン自体は画面に表示しません。</p><p>ログアウトはアプリの状態とCognitoのセッションを削除します。発行済みJWTの有効期限は別に管理されます。</p></aside>
      <footer>LOCAL LEARNING ENVIRONMENT · 自動更新なし / 期限切れ時は再ログイン</footer>
    </main>
  );
}
