# 環境設定ベース 作成結果

> 本書は2026-12-06の環境整備時点の記録です。現在は`.codex/config.toml`が存在し、アプリとTerraformのソース作成へ進んでいます。現在の手順は[README.md](../../README.md)、進捗は[docs/plan.md](../plan.md)を参照してください。下記の「未配置」や配置元パスを現在の状態として使用しないでください。

作成日：2026-12-06（日本時間）

## 結果
環境設定と作業ルールのベースを作成。アプリ実装は行っていない。
重要：config.tomlは配置用の状態。.codex/config.tomlへは未配置であり、設定変更は有効化されていない。
既存のdocs/reference/HANDOFF.mdは編集していない。既存フォルダ名docsを使用した。

## 作成物
| ファイル | 役割 |
|---|---|
| docs/config.toml | .codex/config.tomlへの配置用設定 |
| AGENTS.md | 自律作業の範囲、絶対パス、品質ループ、停止条件 |
| .env.example | アプリ構成決定後に変数名を追記するテンプレート |
| .gitignore | 環境変数実値、依存、ビルド結果、鍵などの除外 |
| docs/requirements.md | 確定事項、未決定事項、今回の受入条件 |
| docs/plan.md | 進捗、判断、再開手順 |
| docs/SETUP_RESULT.md | 本書 |

## 設定内容と理由
| 項目 | 値・方針 |
|---|---|
| model | gpt-5.5：親と同じモデル。CLI同梱カタログで確認 |
| model_reasoning_effort | high |
| approval_policy | on-request：絶対パスの規則はAGENTS.mdに分離 |
| sandbox_mode | workspace-write：親設定と同じ方式 |
| sandbox_workspace_write.network_access | true：依存取得・ローカル結合確認用 |
| web_search | live |
| shell_environment_policy | coreを継承し、PATH/HOMEとAWSプロファイル・リージョンを許可 |
| 秘密情報 | AWSアクセスキー・セッショントークン・APIキーの環境継承を除外 |

通信は接続先限定ではない。AWS操作や外部公開などの事前承認はAGENTS.md上の作業ルールであり、ネットワークやIAMによる強制遮断ではない。
絶対パスは対象を明確にするための規則であり、サンドボックス権限を拡張しない。
Web検索とコマンド通信は別の設定。
上位のdefault_permissions系設定と混在する環境だが、親にsandbox_modeがあるため従来方式に揃えた。上位設定は変更していない。
環境変数のフィルターは既存設定とマージされる可能性がある。実効環境は新規セッションで秘密の値を出力せず、変数名・有無のみ確認する。

## 検証結果
| 確認 | 結果 |
|---|---|
| tomllibによるTOML構文解析 | 成功 |
| live、on-request、通信true、default_permissions未記載 | 確認済み |
| CLI 0.155.1の同梱モデルカタログ | gpt-5.5とhighを確認。アカウントでの推論実行は未確認 |
| 同等設定を-cで渡したcodex features list | 終了コード0。CLIでの読み込み成功 |
| --strict-configとcodex featuresの併用 | CLIが非対応として拒否。厳格なスキーマ検証の成功とは扱わない |
| .codexディレクトリの作成 | Operation not permittedで拒否。保護を回避せず中止 |
| 実際のプロジェクト設定の読み込み | 未確認：配置前のため |
| AGENTS.mdの新規セッションでの自動読み込み | 未確認 |
| AWS接続・アプリテスト・verify | 未実施。package.jsonも未作成 |

CLI起動時にPATHエイリアスを作成できない旨の警告があったが、上記の設定読み込み確認は終了コード0。
エディターのパッチ適用も実行環境のプロジェクト境界判定で拒否された。通常のファイルはワークスペース内のシェル書き込みで作成できたが、.codexの作成はOS側でも拒否された。

## ユーザー側での配置手順
このセッションの権限制限により、.codexは作成できなかった。ローカルのターミナルで以下を実行する。
既存の設定がある場合に上書きしないよう、cp -nを使用する。

```sh
/bin/mkdir -p '/Applications/個人開発/CodeX/dev-project/OAuth_FullAgent/.codex'
/bin/cp -n '/Applications/個人開発/CodeX/dev-project/OAuth_FullAgent/docs/config.toml' '/Applications/個人開発/CodeX/dev-project/OAuth_FullAgent/.codex/config.toml'
```

既存ファイルがありコピーされなかった場合は、差分を確認してから反映する。
その後、このワークスペースで新しいCodexセッションを開始し、以下を確認する。
1. プロジェクトの信頼状態と、読み込まれたAGENTS.md。
2. 実効モデル、承認方針、Web検索、サンドボックス、通信。
3. ワークスペース内の通常ファイルの編集とローカルコマンド実行。
4. 受入条件を合意後、package.jsonとverifyを用意する。

アプリの詳細構成はHANDOFFに未承認と記録されている。今回の設定承認を、AWSリソース作成や詳細仕様の承認として扱わない。

## 批判的レビューと最終判断
- 親の逐次承認ルールに対する子プロジェクトの例外範囲を明示した。
- 実行権限と作業ルール、設定準備と実際の適用を分けて記録した。
- 同じ原因で3回失敗した場合の停止はプロンプト上の指示であり、強制上限ではない。
- 今回はベースの作成まで完了。設定配置と新規セッションでの動作確認は残っている。

## 公式参照先
- 設定：https://learn.chatgpt.com/docs/config-file/config-basic
- 設定リファレンス：https://learn.chatgpt.com/docs/config-file/config-reference
- 権限：https://learn.chatgpt.com/docs/permissions
- 開発ループ例：https://developers.openai.com/cookbook/examples/codex/iterating-development-workflows-with-codex
