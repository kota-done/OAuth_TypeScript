# 要件と受入条件

## 合意した範囲

- TypeScriptとAmazon Cognitoを利用する会員限定メッセージAPIのソースを作成する。
- Reactのローカル画面、Cognitoのログイン画面、認可コード＋PKCE、API Gateway HTTP API、TypeScript Lambda、JWTとスコープによるAPI保護、DBなし。
- AWS構成はTerraformで定義する。HANDOFFのCDK案は採用しない。
- 認証情報の受け渡しと、アプリ側で必要な実装を追えるコード・説明を用意する。
- エージェントは構成チェックを実行する。AWSデプロイコマンドはユーザーが実行する。
- AWSリソース変更、公開、Git操作は行わない。認証情報を取得・作成しない。

## 実装上の初期設定

次は上記の範囲内で採用した学習用の設定であり、本番要件の合意ではない。

- `oidc-client-ts`でstate、nonce、PKCE、コールバックの処理を行う。
- トークンはメモリのみで保持。認証往復用state/verifierはSDKがsessionStorageに一時保存する。
- 自動更新なし。アクセストークンとIDトークンは5分。リロードと期限切れで再ログインする。
- ログアウトはアプリ状態削除とCognito `/logout`。発行済みJWTの即時無効化は行わない。
- Cognito Lite＋Hosted UI classic。メールによる自己登録・確認、MFAなし。
- 任意のtest_user_emailをtfvarsに指定すると、Cognito生成の仮パスワードをメールで受け取るテストユーザー1人をTerraformで作成する。空文字なら作成しない。パスワードはTerraformに指定しない。applyはユーザーが実行する。
- APIは`GET /message`。`message-api/read`を要求し、成功時は`{ "message": "..." }`を返す。
- ローカル画面は`http://localhost:5173`、コールバックは`/callback`。
- LambdaはNode.js 24、128MB、5秒。ログは7日。AWS実行環境での確認は未実施。

## ソース作成の受入条件

- 型検査・Lint・単体テスト・画面とLambdaのビルドに合格する。
- ブラウザでログイン開始、PKCE、コード交換、state/nonce不一致、API送信、期限切れ、ログアウト、メモリ保持をモックで確認する。
- Terraformのfmt、validate、モックテストに合格する。
- トークン・パスワード・Cookieをコードやログへ残さない。VITE_変数に秘密情報を入れない。
- 実行手順、認証の流れ、検証の限界、残作業を文書化する。
- 批判的レビューの重大な指摘を解消する。

## AWS構築後に必要な確認

- 対象アカウント、名前付きプロファイル、リージョン、一意なドメイン接頭辞、費用をユーザーが確認する。
- 実際のTerraform plan/apply、Cognitoへの登録・メール確認・ログインを確認する。
- 有効なアクセストークンで200、トークンなしで401、スコープなしで403を確認する。
- 改ざん、期限切れ、IDトークンによるAPIアクセスが拒否されることを確認する。
- ログアウト、Cookie、発行済みトークンの有効性を区別して確認する。

上記のAWS実環境での確認は、ローカル構成チェックの成功に含めない。元の引継ぎはreference/HANDOFF.mdに原本として保持する。
