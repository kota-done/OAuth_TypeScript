variable "aws_profile" {
  description = "デプロイに使う既存の名前付きAWSプロファイル。認証情報自体は設定しません。"
  type        = string
  validation {
    condition     = length(trimspace(var.aws_profile)) > 0
    error_message = "名前付きAWSプロファイルを指定してください。"
  }
}

variable "aws_account_id" {
  description = "対象アカウントの誤りを防ぐための12桁のAWSアカウントID。"
  type        = string
  validation {
    condition     = can(regex("^[0-9]{12}$", var.aws_account_id))
    error_message = "AWSアカウントIDは12桁で指定してください。"
  }
}

variable "aws_region" {
  description = "通常のAWSパーティションの対象リージョン。中国・GovCloudは対象外です。"
  type        = string
  default     = "ap-northeast-1"
  validation {
    condition     = can(regex("^(af|ap|ca|eu|il|me|mx|sa|us)-(central|north|northeast|northwest|south|southeast|southwest|east|west)-[0-9]+$", var.aws_region))
    error_message = "通常のAWSリージョン名を指定してください。"
  }
}

variable "project_name" {
  description = "リソース名の接頭辞。"
  type        = string
  default     = "cognito-auth-lab"
  validation {
    condition     = can(regex("^[a-z][a-z0-9-]{2,31}$", var.project_name))
    error_message = "小文字英字で始まる3〜32文字の英数字・ハイフンを指定してください。"
  }
}

variable "cognito_domain_prefix" {
  description = "リージョン内で一意なCognitoドメイン接頭辞。cognitoなどの予約語は避けます。"
  type        = string
  validation {
    condition     = can(regex("^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$", var.cognito_domain_prefix))
    error_message = "1〜63文字の小文字英数字・ハイフンで、先頭・末尾が英数字の接頭辞を指定してください。"
  }
}

variable "test_user_email" {
  description = "任意のテストユーザーの受信可能なメールアドレス。空文字なら作成しません。"
  type        = string
  default     = ""
  nullable    = false
  validation {
    condition = var.test_user_email == "" || (
      length(var.test_user_email) <= 128 &&
      can(regex("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$", var.test_user_email))
    )
    error_message = "未作成なら空文字、作成するなら空白を含まない128文字以内のメールアドレスを指定してください。"
  }
}

variable "frontend_origin" {
  description = "画面のオリジン。パス・末尾スラッシュなし。ローカルHTTPまたはHTTPS。"
  type        = string
  default     = "http://localhost:5173"
  validation {
    condition     = can(regex("^(http://localhost:[0-9]{1,5}|https://[a-zA-Z0-9.-]+(:[0-9]{1,5})?)$", var.frontend_origin))
    error_message = "http://localhost:5173等のローカルURLか、パスなしのHTTPSオリジンを指定してください。"
  }
}
