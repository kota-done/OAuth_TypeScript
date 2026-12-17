# Cognito 認証ラボ

React画面からCognitoでログインし、アクセストークンを使って会員限定APIを呼び出す学習用ソースです。AWS構成はTerraformで定義しています。

認証情報の流れとアプリ側の実装は、[認証フローと実装の対応](docs/auth-flow.md)を参照してください。検証結果と残作業は[作業計画](docs/plan.md)に記録します。

現在の設定と保存済みplanを使う[デプロイ・動作確認・一括削除の手順](docs/deployment.md)を用意しています。applyと削除はユーザーが実行します。

テストユーザーをTerraformで1人登録する場合は、`infra/terraform.tfvars`の`test_user_email`に受信可能なメールを指定してください。空文字なら作成しません。設定後はplanを再作成し、apply時に届く招待メールの仮パスワードで初回ログインします。

## 構成

| 場所 | 役割 |
|---|---|
| `web/src/auth.ts` | PKCE、認証コールバック、トークン保持、ログアウト |
| `web/src/api.ts` | アクセストークンをAuthorizationヘッダーで送る |
| `web/src/App.tsx` | ログイン状態とAPI応答を表示するReact画面 |
| `api/src/handler.ts` | 認証済みリクエストに固定メッセージを返すLambda |
| `infra/` | Cognito、HTTP API、JWTオーソライザー、Lambda、IAM、ログ |
| `tests/browser/` | 実ブラウザとモック認証先を使うテスト |
| `tests/unit/` | Node.jsで実行する画面・Lambdaの単体テスト |
| `scripts/` | Vite／Playwright設定とビルド処理 |

現行文書は`docs/`、初期環境整備の記録は[docs/archive/](docs/archive/)へまとめています。作業計画は`docs/plan.md`に一本化しています。

TypeScript設定は`tsconfig.base.json`を共通部分とし、`web/tsconfig.json`（ブラウザ）、`api/tsconfig.json`（Node.js）、`tests/tsconfig.json`（テスト）、`scripts/tsconfig.json`（開発ツール）に分離しています。`npm run typecheck`で4種類すべてを検査します。テスト設定には、Node.jsでの実行とブラウザコードの検証に必要な型を指定しています。

単体テストは`tests/unit/`、ViteとPlaywrightの設定は`scripts/`へ配置し、各tsconfig.jsonの配下で管理します。単体テストはサブフォルダも再帰収集します。共通設定の`isolatedModules`で、単一ファイル変換で扱えない構文も検査します。現在の構成と将来の分割基準は[ソース構成と拡張時の方針](docs/source-structure.md)を参照してください。

VS Codeでは`.vscode/settings.json`で依存・生成物・キャッシュをエクスプローラーと検索から除外しています。ファイル自体は削除せず、Gitの除外は`.gitignore`で管理します。

画面はローカルで起動します。EC2、DB、S3配信、独自パスワード画面は使用しません。

## 必要なもの

- Node.js 24、npm。
- Terraform 1.17以上、2.0未満。
- AWS構築時のみ、AWS CLIと既存の名前付きプロファイル。

この作業で取得した検証用Node.jsとTerraformは`.cache/bin/`にあります。公式配布のSHA-256と照合済みです。別環境では通常のインストールを利用してください。

## ローカルの構成チェック

以下はこのワークスペースを対象にしたコマンドです。通常のNode.js 24とTerraformがPATHにある場合、PATHの追加は不要です。

```sh
cd '/Applications/個人開発/CodeX/dev-project/OAuth_FullAgent'
export PATH="$PWD/.cache/bin:$PATH"
npm ci --cache "$PWD/.cache/npm"
npm run verify:all
```

`verify`は型検査、Lint、単体テスト、画面とLambdaのビルドです。`verify:infra`はTerraformの`init -backend=false`、`fmt -check`、`validate`、`test`です。`verify:all`で両方を実行します。Terraformテストはすべて`mock_provider`と`command = plan`を使い、AWSへの接続・リソース作成は行いません。`init`はプロバイダーを取得します。`package-lock.json`と`infra/.terraform.lock.hcl`は再現性のため保持します。

ブラウザテストは次のとおりです。認証先とAPIをモックし、実際のCognitoには接続しません。

```sh
export PLAYWRIGHT_BROWSERS_PATH="$PWD/.cache/ms-playwright"
npx playwright install chromium
npm run test:browser
```

ブラウザテスト用サーバーは`localhost:5174`を使用し、モック用の公開設定を注入します。テストは実際のJWT署名検証・メール配信・AWS権限を保証しません。

2026-12-12にChromiumのブラウザテスト7件を全件実行し、失敗・スキップなしで成功しました。PKCEとコード交換、Bearer送信、state/nonce不一致の拒否、スコープ不足の403、期限切れ、ログアウト、メモリ保持と再読込での破棄を確認済みです。通常権限ではChromium起動が制限されるため、この環境ではブラウザテストに限って権限拡張で実行しました。AWS実環境の確認は別途必要です。

## AWS構築の手順（ユーザーが実行）

この手順はCognito、公開HTTP API、Lambda、IAM、CloudWatch Logsを作成します。利用量に応じたAWS料金が発生し得ます。無料枠内であるとは保証していません。検証用のAWSアカウントを使用し、対象と計画を確認してから実行してください。

1. `infra/terraform.tfvars.example`を`infra/terraform.tfvars`へコピーし、プロファイル名・対象アカウントID・リージョン・一意なCognitoドメイン接頭辞を設定します。パスワードやAWSキーは書きません。
2. 名前付きプロファイルで対象を確認します。SSOの場合は先に通常のSSOログインを行ってください。
3. ビルド、計画の確認、適用を行います。

```sh
# 例のprofile名は実際の既存プロファイル名へ置換してください。
aws sts get-caller-identity --profile YOUR_NAMED_PROFILE --region ap-northeast-1
npm run build
terraform -chdir=infra init
terraform -chdir=infra plan -out=auth.tfplan
terraform -chdir=infra apply auth.tfplan
terraform -chdir=infra output -raw frontend_env > .env.local
npm run dev
```

`http://localhost:5173`を開いてください。`127.0.0.1`への読み替えやポート変更をすると、登録したコールバックURL・CORS許可元と一致しません。設定変更後はViteを再起動します。

`.env.local`にはクライアントIDや公開URLだけが入ります。`VITE_`変数はブラウザへ配布されるため、シークレット、AWSキー、トークンを追加してはいけません。

Terraformのstateには構成情報が含まれます。この例はローカルstateを使用する個人学習用です。state・保存済みplan・tfvarsはGit管理から除外しています。共有環境では別途アクセス制御・暗号化・ロックを備えたバックエンドを設計してください。

## 試し方

1. 「トークンなしで試す」：401を確認します。
2. 「Cognitoでログイン」：Cognitoの画面でユーザー登録とメール確認を行います。登録済みの場合はログインします。パスワードはアプリへ送信されません。
3. 「認証付きで取得」：200とメッセージを確認します。
4. 「スコープなしでログインして比較する」→「認証付きで取得」：403を確認します。
5. ページを再読み込み：トークンをメモリにだけ保持するため、アプリは未ログイン状態に戻ります。CognitoのCookieが残っていれば再ログインは省略されることがあります。
6. トークンの期限は5分です。自動更新しないため、期限切れ後は再ログインします。
7. 「ログアウト」：アプリの状態を消してCognitoの`/logout`へ移動し、画面に戻ります。

CognitoはLiteプラン＋Hosted UI classic、メールでの自己登録、MFAなしで定義しています。認証フローを試すための初期設定であり、本番運用に必要な要件は別途決めてください。Cognito標準メール配信には制限があり、大量配信用の構成ではありません。

ログアウト時にリフレッシュトークンもメモリから破棄しますが、失効APIは呼びません。発行済みJWTをAPI Gatewayで即時無効化する構成でもありません。ログアウトとトークンの有効期限の違いは[説明資料](docs/auth-flow.md)に記載しています。

## 削除（ユーザーが実行）

学習が終わったら、対象プロファイル・アカウント・stateを確認してから実行してください。Cognitoの登録ユーザーと保存済みログも削除されます。

```sh
terraform -chdir=infra plan -destroy -out=destroy.tfplan
terraform -chdir=infra apply destroy.tfplan
```

この作業ではAWSへのデプロイ・削除は実行していません。
