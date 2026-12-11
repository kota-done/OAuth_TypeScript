import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { createAuth } from './auth';
import { loadConfig } from './config';
import './style.css';

const root = createRoot(document.getElementById('root')!);
try {
  const config = loadConfig(import.meta.env, window.location.origin);
  const auth = createAuth(config);
  root.render(<StrictMode><App auth={auth} config={config} /></StrictMode>);
} catch (error) {
  // 設定不足でも認可コードをURLに残さないようにします。
  if (window.location.pathname === '/callback') window.history.replaceState({}, '', '/');
  root.render(<main><header><span className="eyebrow">COGNITO AUTH LAB</span><h1>接続設定を準備しましょう。</h1></header><section className="panel"><p role="alert">{error instanceof Error ? error.message : '接続設定を確認してください。'}</p><p>READMEの手順に従って.env.exampleから.env.localを作成し、AWS構築後の出力を設定してください。</p></section></main>);
}
