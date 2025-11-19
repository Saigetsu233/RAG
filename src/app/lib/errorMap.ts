export function classifyAwsError(err: any): string | undefined {
  const name = err?.name as string | undefined;
  const status = err?.$metadata?.httpStatusCode as number | undefined;

  // Secrets Manager に API アクセス失敗
  if (
    [
      "SecretsManagerServiceException",
      "AccessDeniedException",
      "UnrecognizedClientException",
      "ExpiredTokenException",
      "InvalidRequestException",
      "InternalServiceError",
      "EncryptionFailure",
      "DecryptionFailure",
    ].includes(name || "") ||
    (typeof status === "number" && status >= 500)
  ) {
    return "ERR_03_1_004_003";
  }

  // DynamoDB に API アクセス失敗（接続/権限/5xx）
  if (
    [
      "UnknownEndpoint",
      "TimeoutError",
      "NetworkingError",
      "InternalServerError",
      "AccessDeniedException",
      "ThrottlingException",
    ].includes(name || "") ||
    (typeof status === "number" && status >= 500)
  ) {
    return "ERR_03_1_005_003";
  }

  // DynamoDB からデータ取得失敗（4xx/検証系）
  if (
    [
      "ResourceNotFoundException",
      "ValidationException",
      "ConditionalCheckFailedException",
      "SerializationException",
    ].includes(name || "") ||
    (typeof status === "number" && status >= 400 && status < 500)
  ) {
    return "ERR_03_1_005_005";
  }

  return undefined;
} 