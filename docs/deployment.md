# デプロイ・動作確認・一括削除の手順

更新日：2026-12-17。実行者はユーザーです。この文書の保存時点ではapplyとAWSリソース作成・削除は未実施です。

## 1. 作業場所と接続先を確認する

```sh
cd '/Applications/個人開発/CodeX/dev-project/OAuth_FullAgent'
export PATH="$PWD/.cache/bin:$PATH"

aws sts get-caller-identity \
  --profile AdministratorAccess-992382700208 \
  --region ap-northeast-1 \
  --query '{Account:Account,Arn:Arn}' \
  --output json \
  --no-cli-pager
```

Accountが992382700208であることを確認します。SSO期限切れなら、次を実行してから再確認します。

```sh
aws sso login --profile AdministratorAccess-992382700208
```

設定はinfra/terraform.tfvarsです。東京リージョン、画面はhttp://localhost:5173、Cognitoドメイン接頭辞はoauth-fullagent-dev-a7c92dです。tfvarsをサンプルで上書きしないでください。

## 2. 保存済みの計画を確認する

```sh
terraform -chdir=infra show -no-color ../.cache/predeploy.tfplan
```

2026-12-17にメール設定後のplanを再作成し、保存済みの計画は新規15件・変更0件・削除0件です。Cognito基盤関連4件、HTTP API関連5件、IAM関連2件、Lambda関連2件、ロググループ1件、テストユーザー1件を作成します。利用に応じたAWS料金が発生し得ます。

保存済みplanの作成後にソース・Terraform設定・tfvars・LambdaのZIPを変更した場合、または時間が経過した場合は、次の順で再作成して確認します。CognitoユーザーをTerraformへ追加する場合も再作成が必要です。

```sh
npm run build
terraform -chdir=infra init -input=false
terraform -chdir=infra plan -input=false -out=../.cache/predeploy.tfplan
terraform -chdir=infra show -no-color ../.cache/predeploy.tfplan
```

変更内容が計画に反映されていることを確認します。実AWSへのplan成功だけで、作成権限・クォータ・作成時点の名前確保や実際の認証動作まで確認できるわけではありません。

## 3. 作成を実行する

ここからAWSリソースを作成します。保存済みplanを渡すapplyは、追加のyes確認なしで実行されます。

```sh
terraform -chdir=infra apply ../.cache/predeploy.tfplan
```

テストユーザーを作成しない場合、正常終了の目安は次です。初回構築でテストユーザーも指定した場合は通常15件です。

```text
Apply complete! Resources: 14 added, 0 changed, 0 destroyed.
```

途中で失敗した場合、一部だけ作成されている可能性があります。infra/terraform.tfstateを消さずにエラーを確認し、再度planを確認してから対応します。作成・削除コマンドを同時実行しないでください。

Saved plan is staleは、plan作成後にstateが更新されたことを示します。stateを削除・巻き戻しせず、手順2のplanを再作成して作成・変更・削除の予定を確認し、新しいplanを適用してください。

## 4. ローカル画面を起動する

apply成功後、AWSが出力した公開設定を.env.localへ保存します。既存ファイルに独自設定があれば、先に保管・比較してください。以下のリダイレクトは既存ファイルを上書きします。

```sh
terraform -chdir=infra output -raw frontend_env > .env.local
npm run dev
```

[http://localhost:5173](http://localhost:5173)を開きます。127.0.0.1や別ポートへの置き換えはコールバックURL・CORSと一致しません。.env.localを変更した場合は開発サーバーを再起動します。

VITE_変数はブラウザへ配布されます。AWSキー、パスワード、トークン、クライアントシークレットを追加しないでください。

## 5. 動作確認を行う

| 順番 | 操作 | 期待する結果 |
|---|---|---|
| 1 | トークンなしで試す | HTTP 401 |
| 2 | Cognitoでログイン→新規登録 | Cognito上でメールとパスワードを登録できる |
| 3 | 確認メールのコードを入力し、ログイン | ローカル画面へ戻り、ログイン済み・APIスコープあり |
| 4 | 認証付きで取得 | HTTP 200とメッセージ |
| 5 | スコープなしでログインして比較する→認証付きで取得 | APIスコープなし、HTTP 403 |
| 6 | 通常ログイン後、ページを再読み込み | メモリ上のトークンが消え、アプリは未ログイン |
| 7 | 通常ログイン後、再読み込みせず約5分待つ | 自動更新されず、期限切れで未ログインになる |
| 8 | 再ログイン後、ログアウト | Cognitoを経由して戻り、未ログインになる |

自己登録のパスワードは12文字以上で、英大文字・英小文字・数字・記号を含めます。登録先はAWS上のCognitoユーザープールです。ローカルにユーザーDBを準備する必要はありません。

CognitoのCookieが残っている場合、再ログイン時にパスワード入力を省略することがあります。アプリのメモリ消去とCognitoセッションのログアウトは別です。ログアウト後も発行済みJWTの有効期限は別に管理されます。

ブラウザの開発者ツールのNetworkでもGET /messageのHTTPステータスを確認できます。認可コード・トークン・Cookieを含む通信内容を共有しないでください。

この表だけでは、改ざんトークン・期限切れトークン・IDトークンをAPIへ直接送った場合の拒否まで確認できません。それらは追加の異常系確認です。

## 6. 不要になったら一括削除する

開発サーバーはCtrl+Cで停止します。同じワークスペースで、対象アカウントと既存stateを確認し、以下を実行します。別ターミナルでは手順1の作業場所・PATH設定・認証確認をやり直します。

```sh
terraform -chdir=infra plan -destroy -out=../.cache/destroy.tfplan
```

これは削除計画の作成のみです。基盤14件をすべて作成済みで構成に変更がなければ、通常は0件追加・0件変更・14件削除です。Terraformでテストユーザーも作成した場合は通常15件削除です。削除対象を確認してから次を実行します。保存済みplanのため追加確認なしで削除が始まります。

```sh
terraform -chdir=infra apply ../.cache/destroy.tfplan
```

Terraformが管理するリソースを依存関係に沿って削除するため、通常はコンソールで一つずつ削除する必要はありません。Cognitoに登録したユーザーと保存ログも消えます。Terraform管理外で別途作成したリソースは対象外です。

完了後、次が空であることを確認します。

```sh
terraform -chdir=infra state list
```

削除失敗時はstateを残したままエラーを確認し、削除計画を再作成します。state listが空でも、stateを手動削除した場合などにはAWS上の残存がない根拠になりません。

infra/terraform.tfstateと設定ファイルは削除完了まで保管します。state・plan・tfvarsはGit管理対象外です。ローカルのソースや.env.localは一括削除後も残ります。過去の利用料金は削除しても取り消されません。

## Terraformでテストユーザーを1人登録する

infra/test-user.tfで任意のテストユーザーを定義しています。AWS操作用プロファイルと、アプリへログインするCognitoユーザーは別です。ローカルにユーザーDBは必要ありません。

infra/terraform.tfvarsの次の項目を、ご自身が受信できるメールアドレスへ変更してください。以下のアドレスは例で、そのまま使用しません。

```hcl
test_user_email = "your-address@example.com"
```

空文字のままならテストユーザーは作成されず、従来の自己登録が利用できます。メール形式・空白なし・128文字以内を入力条件として検査します。形式検査は実在・受信可否まで保証しません。

aws_cognito_userが指定先へ招待メールを送る設定です。passwordとtemporary_passwordは指定せず、Cognitoが生成する仮パスワードを受け取ります。手順2でplanを再作成し、aws_cognito_user.test[0]が作成予定に含まれることを確認してから、ご自身でapplyします。メール送信はapply時に発生します。

初回はCognitoのログイン画面へ指定メールと仮パスワードを入力し、新しいパスワードへ変更します。動作確認表の新規登録に代えて、この初回ログインを行います。Cognitoからメール確認を求められたら、受信コードで確認します。仮パスワードの有効期間は現在1日です。期限切れやメール不達は、自動で再招待する実装にはしていません。

この方式ならパスワードをTerraformのコードや入力値へ用意する必要がありません。メールアドレス等のユーザー属性はstateに残るため、stateは適切に保管します。email_verifiedを無条件でtrueにせず、Cognito上で更新される確認状態はTerraformの変更対象から除外します。メール確認・回復の動作は実環境で確認します。

作成後にtest_user_emailを空文字へ戻すと、次回applyでそのユーザーを削除します。メールアドレスを変更するとログイン名も変わるため、ユーザーの置き換えになります。planで削除・再作成を確認してください。同じメールで自己登録した既存ユーザーを自動で取り込む定義ではありません。

今回、実際の受信先は未設定のままです。ユーザー作成・メール送信・実環境の初回ログインは未実施です。

## 参照

- [Terraform apply](https://developer.hashicorp.com/terraform/cli/commands/apply)
- [Terraform destroy](https://developer.hashicorp.com/terraform/cli/commands/destroy)
- [AWS provider 6.75.0のCognitoユーザー定義](https://github.com/hashicorp/terraform-provider-aws/blob/v6.75.0/website/docs/r/cognito_user.html.markdown)
- [Cognito AdminCreateUser](https://docs.aws.amazon.com/cognito-user-identity-pools/latest/APIReference/API_AdminCreateUser.html)
