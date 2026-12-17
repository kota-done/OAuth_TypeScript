# 認証情報の流れとアプリ側の実装

パスワードの確認はCognitoが担当し、アプリは戻ってきた認可コードをトークンへ交換します。APIへ送るのはアクセストークンです。API GatewayがJWTを検証してからLambdaを呼び出します。

## ログイン認証のOKを出すのは誰か

**ログイン認証のOKを出すのはCognitoです。認可コードが返る時点で、Cognitoでの本人確認は成功しています。**

次は、Cognitoのログイン画面でメールアドレスとパスワードを入力する場合のワークフローです。

```text
① Webアプリで「Cognitoでログイン」を押す
   ↓
② ブラウザがCognitoのログイン画面へ移動する
   ↓
③ 利用者がメールアドレス・パスワードを入力する
   ↓
④ Cognitoが、ユーザープールに登録された情報を使って本人確認する
   ↓
⑤ Cognitoが「認証OK」と判断する
   ↓
⑥ Cognitoが認可コードを発行して、Webアプリへ戻す
   ↓
⑦ アプリが認可コード＋verifierをCognitoへ送る
   ↓
⑧ CognitoがコードとPKCEを確認し、トークンを発行する
```

本人確認は④、認証OKの判断は⑤で行います。有効なCognitoログインセッションがある場合は、パスワードの再入力が省略される場合があります。

| 確認すること | 判断する担当 |
|---|---|
| 入力したアカウント・パスワードでログインしてよいか | Cognito |
| 戻ってきた応答が、今回開始したログインに対応するか | ブラウザ内のSDK：state・nonceの確認 |
| 認可コードをトークンへ交換してよいか | Cognito：コード・PKCEの確認 |
| 発行済みトークンでメッセージAPIを使ってよいか | API Gateway：JWT・スコープの確認 |

パスワードの確認処理はAWSのCognitoが提供します。ReactやLambdaでは、認証の開始・応答の確認・APIアクセス時の確認を実装しています。

## 全体の流れ

```mermaid
sequenceDiagram
    actor User as 利用者
    participant Web as React画面
    participant Cognito as Cognito
    participant API as API Gateway
    participant Lambda as Lambda
    User->>Web: ログイン
    Note over Web: state・nonce・code_verifier生成<br/>verifierからS256 challengeを生成
    Web->>Cognito: /oauth2/authorize<br/>client_id・redirect_uri・scope・state・nonce・challenge
    User->>Cognito: メールアドレス・パスワードでログイン
    Note over Cognito: ユーザープールで本人確認<br/>Cognitoが認証OKを判断して認可コードを発行
    Cognito-->>Web: /callback?code=...&state=...
    Note over Web: URLからコードを除去・stateを照合
    Web->>Cognito: POST /oauth2/token<br/>code・code_verifier・client_id・redirect_uri
    Cognito-->>Web: ID・アクセス・リフレッシュトークン
    Note over Web: nonceなどの応答整合性を確認<br/>トークンはメモリに保持
    User->>Web: 「認証付きで取得」を押す
    Web->>API: GET /message<br/>Authorization: Bearer アクセストークン
    Note over API: 署名・issuer・client_id/aud・期限・スコープ検証
    API->>Lambda: 検証済みクレーム・スコープ
    Lambda-->>API: 200 + メッセージ
    API-->>Web: API応答を返す
```

## 受け渡す情報と保存先

| 情報 | 用途・渡す先 | この実装での保存 |
|---|---|---|
| メールアドレス・パスワード | 利用者がCognito画面へ直接入力 | アプリでは保持しない |
| `client_id` | どのアプリの認証要求かをCognitoへ伝える公開識別子 | `.env.local`から画面へ配布 |
| `state` | 認証開始と戻りを結び付ける | SDKが`sessionStorage`へ一時保存・照合後に削除 |
| `nonce` | 認証要求とIDトークンを結び付ける | SDKの一時stateに保存・応答で照合 |
| `code_verifier` | 認可コードを開始した画面だけが交換できるようにするPKCEの値 | SDKの一時stateに保存・トークン交換で送信 |
| `code_challenge` | verifierをS256で変換した値 | 認可要求でCognitoへ送信 |
| 認可コード | トークン交換用の短時間・一回限りのコード | コールバックで読み、URLから即座に除去 |
| IDトークン | ログインしたユーザーについての情報 | メモリのみ。APIの認可には使わない |
| アクセストークン | `message-api/read`を持ってAPIを呼ぶ | メモリのみ。Authorizationヘッダーで送信 |
| リフレッシュトークン | 通常はトークン更新用 | SDKのユーザー情報と一緒にメモリのみ。本例では更新に使わない |

PKCEの処理、state・nonceの照合は`oidc-client-ts`へ委譲しています。パスワードやトークンを扱う独自のログ機能は追加していません。ブラウザのネットワークパネルでは機密の通信内容が見えるため、HARやスクリーンショットに実トークンを保存しないでください。

## アプリ側で必要な実装

| 処理 | 実装箇所 | 内容 |
|---|---|---|
| 公開設定の読込 | `web/src/config.ts` | issuer、Cognitoドメイン、client ID、API URL、scopeを読む。ダミー値や不正URLを拒否 |
| 認証開始 | `web/src/auth.ts`の`login` | SDKでstate・PKCEを生成。nonceも設定しCognitoへリダイレクト |
| コールバック | 同`initialize` | `/callback`を一度だけ処理。URLを消してからコード交換。StrictModeでも交換を重複させない |
| トークン保持 | 同`userStore` | `InMemoryWebStorage`を使用。`localStorage`・`sessionStorage`へトークンを保存しない |
| API呼び出し | `web/src/api.ts` | アクセストークンをBearerヘッダーに設定。URL・本文へ入れない。10秒でタイムアウト |
| 状態とエラー | `web/src/App.tsx` | 認証中の操作抑止、期限切れで状態破棄、401/403の区別、認証エラーを一般化 |
| ログアウト | `web/src/auth.ts`の`logout` | メモリを削除後、Cognito `/logout`へ`client_id`と`logout_uri`だけを渡す |
| サーバー処理 | `api/src/handler.ts` | Gatewayからの情報でaccess token・ユーザー・必要scopeを再確認。メッセージを返す |

画面の「ログイン済み」表示は利用者向けの状態管理です。APIの保護はAPI GatewayのJWTオーソライザーとルートのスコープ設定が担当します。Lambdaへ認証済みイベントを偽装して直接渡せる権限を一般利用者へ与えてはいけません。

## AWS側で必要な設定

`infra/main.tf`に次を定義しています。

- Cognitoのユーザープール、公開クライアント、Hosted UI classic、`message-api/read`スコープ。
- 認可コードフローだけを許可。SPAにはクライアントシークレットを発行しない。
- コールバック`http://localhost:5173/callback`、ログアウト先`http://localhost:5173/`。
- `GET /message`のJWTオーソライザー。発行者はユーザープール、宛先はクライアントID、受け取り元はAuthorizationヘッダー。
- ルートに`message-api/read`を要求。CORSの許可元は画面オリジンだけ。
- API Gatewayから対象Lambdaへの呼び出し権限を、対象アカウントと`GET /message`へ制限。
- Lambda実行ロールは自分のロググループへの書き込みだけを許可。Lambda関数URLは作らない。

API GatewayはJWTの署名・発行者・宛先・時間のクレームと必要スコープを検証します。Cognitoアクセストークンでは`aud`がなければ`client_id`が照合されます。Lambdaで単にJWTの文字列をデコードして信用する構成ではありません。[AWS公式：JWTオーソライザー](https://docs.aws.amazon.com/apigateway/latest/developerguide/http-api-jwt-authorizer.html)

カスタムスコープは、この例ではクライアントに許可されたAPI利用権限です。ユーザーごとの管理者権限・契約状態・データ所有者を区別するものではなく、全登録ユーザーが通常ログイン時に要求できます。その区別が必要になったらAPI側に追加の認可処理を実装します。

## 学習上の確認点

| 操作 | 期待すること | 検証する場所 |
|---|---|---|
| 通常ログイン→API | 200 | 画面、Gateway、Lambda |
| トークンなし | 401 | Gatewayで拒否 |
| スコープなしでログイン→API | 403 | Gatewayで拒否 |
| IDトークンをAPIへ渡す | 必要スコープがないため拒否 | AWS環境で別途確認 |
| 改ざん・期限切れのアクセストークン | 拒否 | Gatewayの署名・時間検証をAWS環境で別途確認 |
| state/nonce不一致 | ログイン状態にしない | SDKの応答検証 |
| リロード | アプリは未ログインに戻る | メモリ保持 |
| ログアウト | アプリ状態とCognito Cookieを削除 | Cognito `/logout` |

期限は5分、自動更新なしです。リフレッシュトークンは発行され得ますが、このアプリから更新や失効のAPIは呼びません。Cognito Cookieが残っていれば、リロード後に再ログインしても認証入力が省略される場合があります。

ログアウトは、すでに発行されたアクセストークンをAPI Gatewayで直ちに使えなくする操作ではありません。GatewayはJWTを検証するため、発行済みの値を別の場所に保持していれば、期限まで使える場合があります。リフレッシュトークンの失効、すべてのセッション終了、独自の即時失効チェックはこの例の範囲外です。[AWS公式：ログアウト](https://docs.aws.amazon.com/cognito/latest/developerguide/logout-endpoint.html)

## 参考資料

- [Cognitoの認可要求・PKCE・state・nonce](https://docs.aws.amazon.com/cognito/latest/developerguide/authorization-endpoint.html)
- [oidc-client-tsの設定とCognito向けの注意点](https://authts.github.io/oidc-client-ts/)
- [Terraformのプロバイダーモック](https://developer.hashicorp.com/terraform/language/tests/mocking)

実ブラウザテストの認証先はモックです。実際のパスワード認証、メール確認、Cognitoのトークン発行、Gatewayの署名検証は、AWS構築後に上記の手順で確認する必要があります。
