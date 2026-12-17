# 作業計画と進捗

## 現在の状態

アプリとTerraformのソース作成、ローカル構成チェック、モック通信を使った実ブラウザテスト7件は完了。ユーザーがAWSへのapplyと実環境の主要動作確認を完了し、2026-12-18に今回の検証は十分と判断。同日の追加依頼により、今回作成したAWSリソース15件は一括削除済み。ローカルのソースと設定は保持しています。

## AWS環境の一括削除（2026-12-18）

- ユーザーのAWS環境破棄の依頼に従い、アカウント992382700208・東京リージョンのdestroy計画を作成。.cache/destroy.tfplanは追加0件・変更0件・削除15件で、今回の管理対象のみであることを確認。
- 保存済みdestroy計画をapplyし、終了コード0、0 added・0 changed・15 destroyedを確認。Cognitoユーザーを含む認証基盤、HTTP API、Lambda、IAM、ロググループを削除。
- terraform state listは空。認証キャッシュへのアクセス権限拡張後、AWSの読み取りAPIでもHTTP API・Cognitoプール・ドメイン・IAMロール・Lambdaが不存在、ロググループ検索が空であることを確認。
- ローカルのソース、tfvars、.env.local、stateとバックアップ、計画等は削除せず保持。削除ログのメールは伏せ字に加工。AWS環境は利用できなくなったため、再利用には新しいplanで構築し直し、公開接続設定を更新する。
- Terraform管理外のリソースは削除対象外。過去の利用料金を取り消す操作ではない。

## 今回の変更のコミット（2026-12-18）

- ユーザーからローカル開発サーバーの停止報告と、今回の変更のコミット依頼を受領。ソース・テスト・認証説明・構築/削除手順・作業記録を対象とする。
- 実メールアドレス・認証情報・ローカルtfvars・.env.local・Terraform state/plan・キャッシュ・実行ログを除外する。公開サンプルとモックテストのexample.comアドレスはダミー値として保持。
- 既存の検証成功記録とレビュー判断safe to adoptを維持し、追加テスト・AWS操作・pushは行わない。ステージ9ファイルの実メール一致・ダミー以外のメール・認証情報パターン・禁止ファイルの検査は問題なし。state/plan等の除外とgit diff --cached --checkも成功。

## 実環境確認の完了（2026-12-18）

- ユーザーからapply成功・招待メール受信、初回ログイン、APIの200・トークンなし401・スコープなし403の成功報告を受領。
- 続いてトークン期限切れ、ページ再読み込みによるメモリ上のトークン破棄、ログアウトの手順を案内し、ユーザーから確認完了および検証は十分との判断を受領。これらはユーザー実施結果であり、エージェントによる実測とは区別する。
- 改ざんJWT・期限切れJWT・IDトークンを実APIへ直接送る追加の異常系確認は未実施のままとし、確認済みには含めない。今回のユーザー判断により追加検証は行わない。
- エージェントによるapply・AWSリソース変更・削除は実施していない。環境は削除しておらず、不要時はdocs/deployment.mdの一括削除手順をユーザーが実行する。

## Saved plan is staleへの対応（2026-12-18）

- ユーザーのapply時にSaved plan is staleが発生。ローカルstateはserial=1でarchive_fileデータソースのみを含み、AWSのmanagedリソース登録はなかった。stateを更新した操作は未特定で、stateの削除・巻き戻しは行わない。
- 最新stateを使って実AWSのplanを再作成し、.cache/predeploy.tfplanを更新。終了コード0、新規15件・変更0件・削除0件。対象はアカウント992382700208・東京リージョン。
- 全変数検証pass、テストユーザー1人・設定メールとの一致・EMAIL招待・パスワード未指定を再確認。重大な問題なし、safe to adopt。計画ログのメールは伏せ字に加工。
- apply・ユーザー作成・メール送信は実施していない。次はユーザーが更新済みplanを確認し、他のTerraform操作を同時実行せずにapplyを再試行する。

## テストユーザーを含む実AWS planの再実行（2026-12-17）

- ユーザーがローカルtfvarsへメールを設定した後、明示依頼に従い実AWSのterraform planを再実行。終了コード0、新規15件・変更0件・削除0件。保存済み.cache/predeploy.tfplanは今回の計画で更新済み。
- 対象設定はアカウント992382700208・東京リージョン。7項目の変数検証はすべてpass、plan JSONはerrored=false、complete=true、applyable=true。
- 基盤14件とaws_cognito_user.test[0]の新規作成を確認。ユーザーは1人、設定メールとログイン名・email属性は一致、招待先はEMAIL、enabled=true。passwordとtemporary_passwordは未指定、message_actionは未指定で招待を抑制せず、email_verifiedも強制しない。
- planと定義をレビューし、JWTと必要スコープ、localhost限定CORS、公開クライアントのcode flow、Lambda呼び出し先アカウント制限と整合。既存のメール確認状態を戻さないlifecycleも維持。重大な問題なし、safe to adopt。
- メールの実値は報告・文書へ記載しない。ローカルの計画ログはメールを伏せ字に加工し、tfvars・plan・ログがGit管理対象外であることを確認。保存済みplan自体には適用に必要なメール情報が含まれる。
- apply・AWSリソース変更・ユーザー作成・メール送信は未実施。メール実在性、配信、初回パスワード変更、実API動作、作成権限・クォータはplanだけでは検証できない。次はユーザーが更新済み計画を確認してapplyする。設定等を変更した場合は再度planを作成する。

## 任意のテストユーザー定義の追加（2026-12-17）

- ユーザーの依頼によりinfra/test-user.tfにaws_cognito_user.testを追加。terraform.tfvarsのtest_user_emailが空文字なら0人、指定されていれば1人を作成。ローカルtfvarsとサンプルへ空文字の設定欄を追加し、既存の接続先は維持。
- メールの基本形式・空白なし・ログイン名上限128文字を検証。パスワードはコード・tfvarsで指定せず、Cognito生成の仮パスワードをEMAILで招待。メール確認済みフラグは強制設定せず、Cognito上で変わるemail_verifiedのみignore_changesで保持する。
- テストはAWSモックのplanのみ。未設定時の非作成、指定時の1人作成・招待先・パスワード未指定、不正形式・空白・長さ超過の拒否を確認し、既存3件と合わせて7件成功。
- npm run verify:allは終了コード0。型検査・Lint・単体/SDKテスト21件・Web/Lambdaビルド・Terraform init/fmt/validate/testが成功。レビューで確認状態の更新を戻すリスクに対応した後、verify:infraを再実行して7件成功。
- レビュー対象は任意ユーザー、入力検証、招待、既存認証との整合、作成後の属性変更と削除、手順書、テスト。重大な問題なし、safe to adopt。継続的な確認候補はTerraformモックテスト7件のCI実行。
- README・要件・デプロイ手順を更新。初回はメール指定で通常15件、未指定で14件。メールを空文字に戻すとユーザー削除、別メールへ変更すると置き換えになることを記載。
- 実際の受信先は未設定。AWSのplan/apply・ユーザー作成・メール送信は今回実施していない。招待メール配信と初回パスワード変更、メール確認は実環境で未検証。ブラウザテストはアプリ変更がないため再実行していない。
- 次はユーザーがtfvarsに受信先を設定し、実AWSのplanを必ず再作成する。以前の.cache/predeploy.tfplanには今回の定義が含まれないため、そのまま適用しない。

## デプロイ・確認・削除手順の保存（2026-12-17）

- ユーザーの依頼によりdocs/deployment.mdへ接続先確認、保存済みplanの確認と適用、公開設定の出力、画面の動作確認、一括削除とstate保管の手順を保存。READMEから参照を追加。
- Cognitoのテストユーザーは自己登録で作成でき、ローカルDBは不要。Terraformで1人を管理する場合は、受信先メールを指定し、Cognito生成の仮パスワードを招待メールで受け取る案を記載。受信先は未指定で、追加定義は未実装。追加する場合は保存済みplanの再作成が必要。
- 文書のみ変更。apply、AWSへの追加照会、ユーザー作成、メール送信は未実施。手順と既存の設定・画面・出力定義を照合し、ローカルリンクとgit diff --checkは成功。レビューで重大な問題なし、文書の判断はsafe to adopt。

## 実AWSに対するTerraform plan（2026-12-17）

- ユーザーの明示依頼により、実AWSプロバイダーでterraform plan -input=false -no-colorを実行し、終了コード0。保存先は.cache/predeploy.tfplan（Git管理対象外）。applyは実行していない。
- STS照会で対象アカウント992382700208を再確認。指定プロファイルと東京リージョン、6項目の実値が保存済みplanへ反映され、全変数validationはpass。plan JSONはerrored=false、applyable=true、complete=true。
- 計画は新規14件・変更0件・削除0件。内訳はCognito4件（ユーザープール、公開クライアント、スコープ定義、ドメイン）、HTTP API関連5件（API、JWT authorizer、Lambda integration、route、stage）、IAM2件（Lambdaロール、ログ用policy）、Lambda2件（関数、APIからの呼び出し許可）、ロググループ1件。
- planの値と元定義を照合し、シークレットなしのcode flow、callback/logout URL、JWTとmessage-api/read、localhost限定CORS、Lambda自身のログ権限、対象アカウントのGET /messageからのみの呼び出し許可を確認。学習用の合意設定（自己登録可・MFAなし・トークン5分・ログ7日）とも一致。重大な問題なし、計画のレビュー判断はsafe to adopt。
- 追加の読み取り照会ではIAMロールauth-lab-lambdaがNoSuchEntity、Lambda auth-lab-messageがResourceNotFoundException、ロググループ検索は空配列、Cognitoドメインも登録情報なし。照会時点でこれらの同名登録は見つからない。AWS作成処理は呼び出していない。
- archiveデータソースがローカルにdist/api/lambda.zipを作成し、ルートにindex.cjsがあることを確認。ZIPもGit管理対象外。tfvarsと実装ソースの変更は不要。
- planの成功は作成権限・サービスクォータ・作成時点の名前確保・実認証/API動作の成功を保証しない。未作成のID/ARN/URLはknown after apply。次はユーザーが計画と費用を確認してapplyを判断する。時間経過やソース・設定・ZIPの変更がある場合はplanを再作成して確認する。

## デプロイ前のローカル構成チェック（2026-12-17）

- terraform.tfvarsの6項目（プロファイル、アカウントID、リージョン、プロジェクト名、Cognitoドメイン接頭辞、画面オリジン）が揃い、variables.tfの入力条件に適合することを照合。未置換のダミー値なし。アカウントは以前のSTS照会、ドメインは同日のDescribeUserPoolDomain照会で確認済み。今回の統合チェックではAWSへ再照会していない。
- npm run verify:allは終了コード0。4構成の型検査・Lint・単体/SDKテスト21件・Web/Lambdaビルド・Terraform init -backend=false・fmt -check -recursive・validate・モックテスト3件に成功。
- Terraformモックテストはテスト用変数を使用。実値の確認とは区別し、実AWSに対するplanやデプロイ権限の検証済みとは扱わない。
- レビュー対象は設定6項目、プロバイダーのアカウント制限、コールバック/ログアウトURL、CORS、JWT/スコープ、Lambdaのビルド参照。合意したローカル画面＋AWS認証/API構成との整合を確認。重大な問題なし、ローカル構成としてsafe to adopt。
- ソースとtfvarsの変更は不要。ブラウザテストは今回再実行せず、以前の7件成功記録を維持。実AWSのplan/apply・リソース変更は未実施。次はユーザー側で実際のplanを確認してからデプロイし、出力された公開設定を.env.localへ反映して実環境の認証/APIを確認する。

## Cognitoドメイン候補の確認（2026-12-17）

- 指定プロファイルと東京リージョンでDescribeUserPoolDomainを実行し、oauth-fullagent-dev-a7c92dの応答がDomainDescription={}であることを確認。照会時点で使用中の登録は見つからなかった。
- ユーザーの条件付き指示に従い、infra/terraform.tfvarsのcognito_domain_prefixへ候補を設定。他の設定値は維持。
- 名前の予約・AWSリソース変更・plan/applyは未実施。作成時点の利用可否とデプロイ権限は未確認。

## デプロイ設定の準備（2026-12-15）

- ユーザー指定の名前付きプロファイルをローカルのinfra/terraform.tfvarsへ設定。サンプルファイルは変更しない。
- アカウントIDとCognitoドメイン接頭辞は未設定のダミー値を維持。プロファイル名から実際の接続先アカウントを確定しない。
- AWSへの接続、plan/apply、認証情報の取得・作成は行わない。次は対象アカウントを確認して残る設定を確定する。
- 追加依頼を受け、指定プロファイルでSTS GetCallerIdentityによる読み取り確認を実行したが、SSOトークン期限切れ・更新失敗で終了。接続先は未確認のため、tfvarsのアカウントIDは変更していない。ユーザーのSSO再ログイン後に再確認する。plan/applyは未実施。
- ユーザーのSSO再ログイン後、認証キャッシュへのアクセスに必要な権限拡張の承認を得てSTS照会に成功。接続先が指定プロファイル名のアカウントIDと一致したため、infra/terraform.tfvarsのaws_account_idへ反映した。
- Terraform書式チェックと設定値の照合、Git管理対象外であることの確認を実施。設定変更のレビュー判断はsafe to adopt。実際のデプロイ権限とCognitoドメインの利用可否は未確認で、ドメイン接頭辞のダミー値は今後変更が必要。plan/applyは実施していない。

## 認証ワークフローの保存（2026-12-15）

- ユーザーの依頼により、会話で説明した8段階のログインワークフローをdocs/auth-flow.mdへ保存。
- Cognitoが本人確認して認証OKを出す箇所と、SDK・Cognito・API Gatewayの検証の役割を明記。
- 既存シーケンス図にも本人確認の判断と、API取得ボタンの操作を追記。API応答はGateway経由と明示。
- 文書のみ更新。アプリ・Terraformの実装変更、AWS操作、Git操作は行っていない。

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
