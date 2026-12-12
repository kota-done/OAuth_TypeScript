# ソース構成と拡張時の方針

現在は`web/`・`api/`・`infra/`の分離と、単一のpackage.jsonを維持します。テストと開発設定は、それぞれのtsconfig.jsonがあるディレクトリ配下へ配置します。将来の機能分割は、画面・API・デプロイ単位が増えた段階で行います。

この文書の「現在の構成」は実装済みです。「拡張案」は参考案であり、追加機能やAWS変更の承認ではありません。将来用の空ディレクトリや未使用ライブラリは作成していません。

## 背景と解消した問題

- TypeScriptは設定ファイルの継承と複数プロジェクトへの分割を提供します。フォルダ名を揃えるだけでなく、実行環境・責務・設定の適用範囲を合わせることを重視します。
- 以前の単体テストとVite／Playwright設定は、CLIではtsconfigの対象でも、単独で開いた言語サーバーでは推論プロジェクトに所属していました。設定のあるディレクトリ配下へ移動し、編集時も同じ設定を認識できるようにします。
- 単体テストの指定を再帰化し、機能別サブフォルダへ追加したテストの実行漏れを防ぎます。
- Viteが推奨するisolatedModulesを有効にし、単一ファイル変換で扱えない構文を型検査で検出します。

## 現在の構成（実装済み）

```text
.
├── web/
│   ├── src/                   # React画面・認証クライアント・API通信
│   ├── index.html
│   └── tsconfig.json          # ブラウザの型
├── api/
│   ├── src/handler.ts         # Lambda
│   └── tsconfig.json          # Node.jsの型
├── infra/                    # Terraformとモックテスト
├── tests/
│   ├── unit/
│   │   ├── web/               # 認証・API通信・設定の単体テスト
│   │   └── api/               # Lambdaの単体テスト
│   ├── browser/               # Playwrightのブラウザテスト
│   └── tsconfig.json          # Node.js＋ブラウザコード検証用の型
├── scripts/
│   ├── vite.config.ts
│   ├── playwright.config.ts
│   ├── build-api.mjs
│   └── tsconfig.json          # 開発ツールのNode.js型
├── docs/
│   ├── source-structure.md    # 本書
│   ├── auth-flow.md
│   ├── requirements.md
│   ├── plan.md                # 現行の作業計画
│   ├── reference/             # 引継ぎ原本
│   └── archive/               # 過去の作業記録
├── tsconfig.base.json         # strict・isolatedModules等の共通設定
├── eslint.config.js
├── package.json
└── package-lock.json
```

依存・生成物・キャッシュはGitから除外します。VS Codeの表示と検索からも除外しますが、ファイルは削除しません。画面の公開環境設定はルートの.env.local、ビルド先はdist/webとdist/apiです。認証情報は構成案・設定例・テスト結果へ書き込みません。

## 配置と依存のルール

| 対象 | 配置・責務 | 避ける依存 |
|---|---|---|
| 画面 | web/src、ブラウザで実行する処理 | Lambda実装、Node.js専用処理、Terraform |
| API | api/src、HTTPイベントと業務処理 | React、ブラウザの保存領域や画面状態 |
| 単体テスト | tests/unit配下の*.test.ts | 実際のAWS認証情報、実トークン |
| ブラウザテスト | tests/browser | 未設定の実AWS環境への暗黙の接続 |
| 開発ツール | scripts配下 | ユーザー向け画面への開発専用処理の混入 |
| 将来の共通契約 | APIの入出力型・必要な実行時検証 | React、AWS SDK、トークン保持、業務処理 |

単体テストは`node --import tsx --test "tests/unit/**/*.test.ts"`で再帰収集します。引用符を維持してNode.jsへglobを渡します。将来.test.tsx等へ拡張する場合は、実行コマンドとtests/tsconfig.jsonの両方を更新し、必要なテスト環境を選定します。

型検査設定の分離だけで、すべてのimport方向が強制されるわけではありません。共通コードや複数の開発者が増えたら、ESLintのimport制限などで上記の方向を継続検査します。

## 拡張するタイミングと案

| きっかけ | 改善案 | 期待する効果 |
|---|---|---|
| 複数画面で認証状態を使う | useAuthフックと必要に応じたProviderへ状態管理を抽出 | SDKの購読・期限切れ・ログアウト処理を共有 |
| App.tsxで複数機能を扱う | auth、message等の機能単位へ画面と通信処理を分割 | 機能の変更箇所とテスト範囲を限定 |
| APIルートや業務処理が増える | HTTPハンドラー、認可、業務サービスを分離 | AWSイベント形式と業務ロジックの結合を低減 |
| API契約の変更が繰り返される | 共通の型・スキーマを導入 | フロントとAPIの仕様ずれを検出 |
| AWS設定が探しにくくなる | auth.tf、api.tf、lambda.tf等へ論理的に分割 | 関連設定を見つけやすくする |
| 複数環境・再利用が必要になる | Terraformモジュールと環境別のstateを設計 | 環境間の設定・変更影響を分離 |
| WebとAPIを独立して管理・リリースする | 個別package.jsonとnpm workspacesを導入 | 依存・ビルド・変更単位を分離 |

### 画面・APIが増えた場合の例（未実装）

```text
web/src/
├── app/App.tsx
├── features/
│   ├── auth/                  # auth-client.ts、useAuth.ts、AuthPanel.tsx
│   └── message/               # message-api.ts、MessagePanel.tsx
└── config/env.ts

api/src/
├── handlers/message.ts        # HTTPイベント・レスポンスの変換
├── auth/require-scope.ts      # 複数ハンドラーで共有する認可処理
└── services/message.ts        # 実際に増えた業務ロジック

tests/unit/
├── web/features/              # 機能ごとの単体テスト
└── api/                       # ハンドラー・サービスの単体テスト
```

上記は分割の方向を示す例です。現在の固定メッセージ処理のためだけにサービス層・リポジトリ層を追加する必要はありません。DBが必要になった段階で、保存処理を担うリポジトリの導入を検討します。単にファイル数・階層を増やすことを目的にしません。

共有契約を導入しても、HTTPで受け取ったJSONの実行時検証は必要です。また、ログイン状態の表示とAPI側の認可を分ける責任、トークンの保存先、ログアウトとJWTの有効期限の違いを維持します。

### Terraformの拡張例（未実装）

最初は同じinfraディレクトリ内で責務ごとにファイルを分けます。provider設定はproviders.tf、リソースはauth.tf／api.tf／lambda.tf等へ配置できます。ファイルの分割だけならリソースのアドレスを維持できます。

環境を増やす段階では、例えば次の構成を検討します。

```text
infra/
├── modules/
│   ├── auth/
│   └── message_api/
└── environments/
    ├── dev/                   # main、variables、outputs、providers、backend等
    └── staging/               # 個別の設定とstate
```

モジュール移動ではTerraformのリソースアドレスが変わり得ます。実環境の状態を確認し、必要なmovedブロックやstate移行を設計してから適用します。state操作は別途承認を得ます。

Lambdaの成果物パスとハッシュは、環境のルートからモジュールの入力へ渡す設計にします。モジュール内で`../dist`を推測しないようにします。アカウント・リージョン・プロファイルとstateを環境ごとに確認し、共有stateには暗号化・アクセス制御・ロックを備えたバックエンドを選定します。

### パッケージを分割する場合（未実装）

ルートpackage.jsonのworkspacesからweb、api、必要ならpackages/contractsを管理します。各パッケージに依存とビルドコマンドを置き、ルートの検証コマンドがすべてを実行する形にします。TypeScript Project Referencesを採用する場合は、compositeと型出力、noEmitとの整合も含めて設計・検証します。

## 変更時の確認項目

1. 新しいTypeScriptファイルが意図したtsconfigに所属するか、言語サーバーでも確認する。
2. 新しい階層の単体テストがnpm testで収集され、型検査対象にも含まれるか確認する。
3. npm run verify:allで型検査・Lint・単体テスト・ビルド・Terraformモック検証を行う。
4. パス・環境設定・認証状態に関わる変更はnpm run test:browserでも確認する。
5. TerraformモックとAWS実環境の確認を区別し、デプロイ・state移行は別途計画する。
6. README、認証フロー、docs/plan.md、参照リンクを更新する。

## 参考資料

- [TypeScript：設定の継承](https://www.typescriptlang.org/tsconfig/extends.html)
- [TypeScript：プロジェクト設定](https://www.typescriptlang.org/docs/handbook/tsconfig-json.html)
- [TypeScript：Project References](https://www.typescriptlang.org/docs/handbook/project-references.html)
- [Vite：isolatedModules](https://vite.dev/guide/features.html#isolatedmodules)
- [React：カスタムフックによるロジックの共有](https://react.dev/learn/reusing-logic-with-custom-hooks)
- [Node.js：テストの収集](https://nodejs.org/docs/latest-v24.x/api/test.html#running-tests-from-the-command-line)
- [Terraform：標準モジュール構成](https://developer.hashicorp.com/terraform/language/modules/develop/structure)
- [Terraform：スタイルと構成](https://developer.hashicorp.com/terraform/language/style)
- [npm：workspaces](https://docs.npmjs.com/cli/v11/using-npm/workspaces/)
