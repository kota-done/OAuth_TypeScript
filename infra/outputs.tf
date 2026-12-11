output "user_pool_id" {
  value       = aws_cognito_user_pool.users.id
  description = "CognitoユーザープールID（秘密情報ではありません）。"
}

output "frontend_env" {
  description = "AWS構築後に.env.localへ設定する公開設定。トークンやシークレットは含みません。"
  value       = <<-ENV
    VITE_COGNITO_AUTHORITY=${local.issuer}
    VITE_COGNITO_DOMAIN=${local.cognito_domain}
    VITE_COGNITO_CLIENT_ID=${aws_cognito_user_pool_client.web.id}
    VITE_API_BASE_URL=${aws_apigatewayv2_api.message.api_endpoint}
    VITE_API_SCOPE=${local.api_scope}
  ENV
}
