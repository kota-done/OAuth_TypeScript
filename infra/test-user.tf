resource "aws_cognito_user" "test" {
  count = var.test_user_email == "" ? 0 : 1

  user_pool_id             = aws_cognito_user_pool.users.id
  username                 = var.test_user_email
  desired_delivery_mediums = ["EMAIL"]
  attributes = {
    email = var.test_user_email
  }

  lifecycle {
    # ログイン後にCognitoで確認されたメールの状態を、次回applyで戻さないようにします。
    ignore_changes = [attributes["email_verified"]]
  }

  # パスワードを指定せず、Cognitoが生成する仮パスワードを招待メールで届けます。
  # email_verifiedも指定せず、所有確認済みとして扱うことを避けます。
}
