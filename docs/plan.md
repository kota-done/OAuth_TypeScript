# 作業計画と進捗

## 現在の状態

アプリとTerraformのソース作成、ローカル構成チェック、モック通信を使った実ブラウザテスト7件は完了。残るのはユーザー側でのAWSデプロイ後の実環境確認です。

## 構成評価の指摘対応と拡張案（2026-12-12）

- ユーザーが構成評価で示した3点の改善を承認し、将来の構成案を文書化するよう依頼。
- 単体テスト4ファイルをtests/unit/web・tests/unit/apiへ移動。テスト本体の期待値・検証内容は維持し、importパスだけを更新。
- ViteとPlaywrightの設定をscripts配下へ移動。Viteのroot・envDir・出力先、PlaywrightのtestDir・outputDir・webServer.cwdを明示して既存の動作を維持。
- tests・scriptsのtsconfigを配下のファイルに適用。言語サーバーで単体テストと開発設定4ファイルが推論プロジェクトではなく対応するtsconfigに所属することを確認。
- npm testを引用符付きの再帰globへ変更。tests/unitのサブフォルダにある4ファイル、計21テストを収集して成功。
- isolatedModulesを共通設定で有効化。全13 TypeScriptファイルが4つの型検査設定のいずれかに含まれることを確認。
- npm run verify:allは終了コード0。型検査・Lint・21テスト・画面とLambdaのビルド・Terraform fmt/validate・モックテスト3件が成功。
- npm run test:browserは移動後の設定で7件成功、終了コード0、3.0秒。承認済みの権限拡張でChromiumを起動し、モック通信のみで確認。test-resultsは従来どおりルート配下に出力。
- docs/source-structure.mdへ現状、配置・依存のルール、機能増加時の構成例、Terraformの環境分離、パッケージ分割、移行時の注意と検証項目を記載。将来案は未実装・追加承認対象と区別。
- generic-code-reviewで移動漏れ・設定認識・テスト収集・出力先・過剰実装を確認。重大な問題なし、最終判断はsafe to adopt。Web/APIの実行ソースは変更なし。全Markdownのローカルリンクも有効。
- 継続的な確認候補：新しいテストや開発設定を追加した際のtsconfig所属と収集漏れをCIでも検査する。
- 実装完了後、ユーザーからコミットを明示的に依頼された。今回の構成改善と拡張案の文書を対象とし、認証情報・ローカル設定・生成物を除外してコミットする。AWS操作とpushは行わない。

## 初回のフォルダ構成整理（2026-12-12、上記対応前）

- ユーザーから提案した整理の実施とコミットを依頼された。
- web/・api/・infra/の役割分離、ルートの依存管理、単体テストのソース隣接配置を維持。
- 旧ルートplan.mdをdocs/archive/bootstrap-plan.mdへ、旧docs/SETUP_RESULT.mdをdocs/archive/SETUP_RESULT.mdへ移動。現行計画は本書へ統一し、移動先のリンクを更新。
- TypeScript共通設定をtsconfig.base.jsonとし、画面・Lambda・テスト・開発ツールの設定を分離。WebにはNodeのグローバル型、LambdaにはDOM型を与えない。
- ESLintのグローバル定義もブラウザ用とNode.js用へ分離。
- .vscode/settings.jsonで依存・生成物・キャッシュを表示と検索から除外。既存ファイル自体は削除しない。
- npm run verify:allは終了コード0。4つの型検査、Lint、21テスト、画面・Lambdaビルド、Terraform fmt/validateとモックテスト3件が成功。
- TypeScriptの仮想ファイルで、Webのdocumentは許可しprocessは拒否、Lambdaのprocessは許可しdocumentは拒否されることを確認。検証用ファイルは保存していない。
- 全Markdownのローカルリンクが有効で、履歴本文は移動前と一致。画面・Lambdaのビルド成果物も変更前のSHA-256と一致。
- generic-code-reviewで移動漏れ、型検査対象の漏れ、環境型の混在、実行コードへの影響を確認。重大な問題なし、判断はsafe to adopt。
- 今回の変更は文書と開発設定のみ。ブラウザ7件の前回成功記録を維持し、今回のブラウザ再実行・AWS操作・pushは行わない。

## ソースのローカルコミット（2026-12-12）

- ユーザーから作成したソースのコミットと、認証情報を含めないことを明示的に依頼された。
- Git管理が未作成だったため、このワークスペースをmainブランチで初期化。
- ソース、テスト、Terraform、依存ロック、手順・要件・進捗文書の38ファイルを対象に内容を確認。
- .env実値、AWS認証情報、Terraform state・plan・tfvars実値、依存、ビルド成果物、キャッシュ、テスト結果を除外。.codexも端末固有設定として.gitignoreへ追加。
- .env.exampleとterraform.tfvars.exampleはダミー値のみ。トークン・秘密鍵・資格情報のパターン検査の候補は、テスト用ダミー値とトークン有効期間の単位であることを確認。
- 既存のGit作者設定を使用。AWS操作とpushは実施しない。

## ブラウザ全件実行（2026-12-12）

- ユーザーから全件実行と問題がある場合の修正を依頼。AWSデプロイは引き続きユーザーが行うと確認。
- `npm run test:browser`をChromium・1ワーカーで実行し、7件成功、失敗・スキップなし、終了コード0。実行時間3.2秒。
- macOSのChromium起動制限に対応するため、承認済みの権限拡張で実行。認証先とAPIはモックのみを使用。
- 未ログイン時の401、PKCE・nonce・コード交換・Bearer送信・メモリ保持・リロード、state不一致の交換拒否、nonce不一致拒否、スコープ不足の403、期限切れ、ログアウトを確認。
- `.last-run.json`はstatus=passed、failedTests=[]を確認。今回のアプリコード・テストコードの変更は不要。
- READMEと本記録を更新。AWSへの接続・デプロイ、Git操作は実施していない。
- generic-code-reviewの観点でテストと画面・認証・API処理を照合。重大な問題なし、判断は `safe to adopt`。実際のCognitoとAPI Gatewayの署名検証はAWS環境で別途確認する。

## ブラウザ全件実行前の再確認（2026-12-12）

- ソース、要件、進捗記録、ローカルツールの存在を再確認。
- `npm run verify:all`を再実行し終了コード0。型検査・Lint・21テスト・画面とLambdaのビルド・Terraform init/fmt/validate・モックテスト3件が成功。
- `.env.local`、`infra/terraform.tfvars`、ローカルの`infra/terraform.tfstate`とバックアップは存在しない。実際のAWS環境の状態は照会していない。
- ブラウザテストは今回再実行せず、前回の全件未完了状態を維持。
- AGENTS.md・.codex/config.toml・HANDOFF.mdは以前のSHA-256と一致。`.git`は存在しない。
- アプリソースの変更、AWS操作、Git操作は実施せず、ビルド成果物の再生成と本記録の追記のみ実施。

## 合意した範囲

- React＋TypeScript、Cognitoログイン、認可コード＋PKCE、HTTP API、TypeScript Lambda、JWTとスコープによる保護、DBなし。
- AWS構成はTerraform。構成チェックはエージェント、デプロイはユーザーが実行する。
- 認証情報の受け渡しとアプリ側の実装をコードと文書で追えるようにする。
- AWSリソース変更、公開、認証情報の取得・作成は行わない。Git初期化とソースのローカルコミットは2026-12-12の追加指示で実施する。

## 作成物

- web/：ログイン、コールバック、ログアウト、認証状態、認証付きAPI呼び出し。PKCE・state・nonceはoidc-client-tsへ委譲。
- api/：アクセストークン、ユーザー識別子、必要スコープを確認して固定メッセージを返すLambda。
- infra/：Cognito Lite＋Hosted UI classic、メール自己登録、公開クライアント、カスタムスコープ、HTTP API、JWTオーソライザー、Lambda、IAM、7日保持ログ。
- トークンはメモリのみ。認証往復用state/verifierはsessionStorageに一時保存。自動更新なし、アクセストークン・IDトークンは5分。
- クライアント・APIルート・Lambdaのスコープはmessage-api/read。CORSは画面オリジンだけ。Lambda呼び出し元は対象アカウントのGET /messageだけ。
- README.md：構成チェック、起動、ユーザー側のAWS構築・削除手順。
- docs/auth-flow.md：シーケンス図、情報の渡し先・保存先、実装箇所、ログアウトとJWTの違い。

## 検証結果（2026-12-11）

最終実行は `npm run verify:all`、終了コード0。

| 確認 | 結果 |
|---|---|
| TypeScript型検査・ESLint | 成功 |
| Node.js単体・SDKテスト | 21件成功、失敗・スキップなし |
| Vite画面ビルド・esbuild Lambdaビルド | 成功 |
| ビルド済みLambdaのhandler読込・モック実行 | 成功、HTTP 200 |
| Terraform init -backend=false | 成功、プロバイダー取得のみ |
| Terraform fmt -check -recursive | 成功 |
| Terraform validate | 成功 |
| Terraform test | モックplanで3件成功、AWS接続なし |
| デスクトップ・390px幅画面 | 保存済みスクリーンショットを目視確認、横にはみ出しなし |
| AGENTS.md・.codex/config.toml・HANDOFF.md | 以前のSHA-256と一致、変更なし |

環境：Node.js 24.23.0、npm 10.9.2、Terraform 1.17.3、AWS provider 6.75.0、archive provider 2.8.1。Node.jsとTerraformは公式SHA-256を照合して.cache/binへ取得。OSやユーザーの既存ツールは変更していません。

### 実ブラウザ検証の経緯（2026-12-12に解消）

- 前回は2件成功後、outputもstatusロールを持つためテスト対象が一意でない問題を検出し、p[role="status"]へ修正。
- その後、macOSのMachPortRendezvous権限エラーとサーバー再起動のため全件再実行が未完了だった。
- 今回、権限拡張で修正後の7件をすべて実行し成功。ブラウザ全件未完了の事項は解消した。
- Node.js上のSDKテストも従来どおり保持。モックでは確認できない実Cognito認証・Gateway署名検証はAWS環境で確認する。

## 批判的レビューと判断

- critical-reviewは利用可能一覧にないため、generic-code-reviewの観点で画面・認証SDK境界・API・Lambda・Terraform・手順を実装後にレビュー。
- 認証の責任分担、コールバック、CORS、スコープ、IAM、失敗・期限切れ時の状態、情報保存先、テストを照合。
- 実装中にnonceの専用パラメーター指定、認証要求のタイムアウト、Node型定義の24への整合、サポート中のESLintへの更新を実施。
- 最終レビューで重大な問題なし。学習用ソースと構成の採用判断は `safe to adopt`。モックによる実ブラウザ全件は確認済み。AWS連携は未確認。
- 継続的なチェック候補：npm run verify:allを将来のCIへ組み込み、JWT保護、スコープ、CORS、Lambda呼び出し制限の退行を検出する。
- 独立したレビュー記録ファイルは作成していない。

## 次の作業

1. ユーザーがREADMEで名前付きプロファイル、アカウント・リージョン、費用、一意なCognitoドメインを確認する。
2. ユーザーが実際のterraform planを確認しapplyする。実アカウントのplan/applyは今回未実施。
3. frontend_env出力を.env.localへ設定しlocalhost:5173で起動する。
4. Cognito登録・メール確認・ログイン、APIの200/401/403、改ざん・期限切れ・IDトークン拒否、ログアウトをAWS環境で確認する。
5. 終了後、ユーザーが削除計画を確認してAWSリソースを削除する。

## 過去の経緯

- 2026-12-09：依頼を受け、構成確認前にLambdaと8テストを作成。ユーザー回答でTerraformと提案構成を採用。
- npmの既存キャッシュでEPERM。所有権を変更せず、許可されたワークスペースの.cache/npmを依存取得に使用。
- ルートplan.mdとdocs/SETUP_RESULT.mdへ、過去の環境整備記録である旨を追記。引継ぎ原本・設定は変更していない。
