// src/app/components/error.ts
export const ERROR_MAP: Record<string, { message: string }> = {
  ERR_API_NETWORK: { message: "サーバーに接続できません。ネットワークをご確認ください。" },
  ERR_API_RESPONSE: { message: "サーバーから不正な応答が返されました。しばらくしてから再度お試しください。" },
  ERR_INPUT_TOO_LONG: { message: "メッセージが長すぎます。短くしてください。" },
  ERR_UNKNOWN: { message: "予期しないエラーが発生しました。もう一度お試しください。" },
};

export const SERVICE_ERROR_MAP: Record<string, { message: string }> = {
  ERR_03_1_004_003: { message: "Secrets ManagerにAPIアクセス失敗" },
  ERR_03_1_005_003: { message: "DynamoDBにAPIアクセス失敗" },
  ERR_03_1_005_005: { message: "DynamoDBからデータ取得失敗" },
};

export const ERROR_CODE_DESC: Record<string, string> = {
  ERR_API_NETWORK: "ネットワークエラー。fetchリクエスト失敗、サーバー無応答、ネットワーク切断など。",
  ERR_API_RESPONSE: "APIレスポンスが不正。JSON解析失敗や'reply'フィールド欠如など。",
  ERR_INPUT_TOO_LONG: "入力内容が最大長を超過。",
  ERR_UNKNOWN: "未捕捉の予期しないエラー。",
  ERR_03_1_004_003: "Secrets Manager に API アクセスできない。認証失敗やリージョン設定不備など。",
  ERR_03_1_005_003: "DynamoDB に API アクセスできない。権限不足、ネットワーク不通など。",
  ERR_03_1_005_005: "DynamoDB データ取得失敗。必須項目の欠落、不整合など。",
};

export function show_error(code: string) {
  if (SERVICE_ERROR_MAP[code]) {
    return `${SERVICE_ERROR_MAP[code].message}\n詳細: ${code}`;
  }
  const err = ERROR_MAP[code] || ERROR_MAP.ERR_UNKNOWN;
  return `${err.message}\n詳細: ${code}`;
}