mock_provider "aws" {
  override_during = plan
  mock_resource "aws_cognito_user_pool" {
    defaults = { id = "ap-northeast-1_testpool" }
  }
  mock_resource "aws_cognito_user_pool_client" {
    defaults = { id = "test-public-client" }
  }
  mock_resource "aws_apigatewayv2_api" {
    defaults = {
      execution_arn = "arn:aws:execute-api:ap-northeast-1:000000000000:testapi"
      api_endpoint  = "https://testapi.execute-api.ap-northeast-1.amazonaws.com"
    }
  }
  mock_resource "aws_iam_role" {
    defaults = { arn = "arn:aws:iam::000000000000:role/test-lambda" }
  }
  mock_resource "aws_cloudwatch_log_group" {
    defaults = { arn = "arn:aws:logs:ap-northeast-1:000000000000:log-group:/aws/lambda/test" }
  }
}

mock_provider "archive" {}

variables {
  aws_profile           = "mock-only-no-aws-connection"
  aws_account_id        = "000000000000"
  cognito_domain_prefix = "auth-lab-unit-test"
}

run "auth_contract" {
  command = plan

  assert {
    condition     = !aws_cognito_user_pool_client.web.generate_secret && aws_cognito_user_pool_client.web.allowed_oauth_flows == toset(["code"])
    error_message = "SPAはシークレットなし・認可コードフローだけを使用します。"
  }
  assert {
    condition     = aws_cognito_user_pool_client.web.callback_urls == toset(["http://localhost:5173/callback"]) && aws_cognito_user_pool_client.web.logout_urls == toset(["http://localhost:5173/"])
    error_message = "コールバックURL・ログアウトURLが画面と一致しません。"
  }
  assert {
    condition     = aws_apigatewayv2_route.message.authorization_type == "JWT" && aws_apigatewayv2_route.message.authorization_scopes == toset(["message-api/read"])
    error_message = "メッセージAPIにはJWTと必要スコープの両方を要求します。"
  }
  assert {
    condition     = toset(aws_apigatewayv2_authorizer.cognito.identity_sources) == toset(["$request.header.Authorization"]) && aws_apigatewayv2_authorizer.cognito.jwt_configuration[0].issuer == "https://cognito-idp.ap-northeast-1.amazonaws.com/ap-northeast-1_testpool" && aws_apigatewayv2_authorizer.cognito.jwt_configuration[0].audience == toset(["test-public-client"])
    error_message = "JWTの受け取り場所・発行者・宛先が一致しません。"
  }
  assert {
    condition     = aws_apigatewayv2_api.message.cors_configuration[0].allow_origins == toset(["http://localhost:5173"])
    error_message = "CORSの許可元は画面オリジンだけに制限します。"
  }
  assert {
    condition     = aws_lambda_function.message.environment[0].variables["REQUIRED_SCOPE"] == "message-api/read" && aws_lambda_function.message.handler == "index.handler"
    error_message = "Lambdaのスコープとエントリーポイントが一致しません。"
  }
  assert {
    condition     = aws_lambda_permission.api.source_arn == "arn:aws:execute-api:ap-northeast-1:000000000000:testapi/*/GET/message" && aws_lambda_permission.api.source_account == "000000000000"
    error_message = "Lambda呼び出し元を対象アカウントのGET /messageへ制限します。"
  }
}

run "reject_public_http_origin" {
  command = plan
  variables {
    frontend_origin = "http://public.example.com"
  }
  expect_failures = [var.frontend_origin]
}

run "reject_invalid_account" {
  command = plan
  variables {
    aws_account_id = "invalid"
  }
  expect_failures = [var.aws_account_id]
}
