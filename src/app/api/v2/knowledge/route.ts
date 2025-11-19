import { NextRequest, NextResponse } from "next/server";
import { DynamoDBClient, QueryCommand, ScanCommand } from "@aws-sdk/client-dynamodb";
import { unmarshall } from "@aws-sdk/util-dynamodb";
import { classifyAwsError } from "@/app/lib/errorMap";
import { validateSession, refreshSessionTTL } from "@/app/lib/sessionManager";
import { SERVICE_ERROR_MAP } from "@/error";

export const runtime = "nodejs"; 

const client = new DynamoDBClient({
  region: process.env.AWS_REGION || "ap-northeast-1",
});

const TABLE_NAME = "POJ-PRS-qa-division-master";

export async function GET(req: NextRequest) {
  try {
    const userId = req.cookies.get('userId')?.value;
    const adGroup = req.cookies.get('adGroup')?.value;
    const sessionId = req.cookies.get('sessionId')?.value;
    const isValidSession = sessionId ? await validateSession(sessionId) : false;
    if (!userId || !adGroup || !sessionId || !isValidSession) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    
    const scan = new ScanCommand({ TableName: TABLE_NAME });
    const res = await client.send(scan);
    const items = (res.Items || []).map((it) => unmarshall(it));

    // ユーザーが操作したのでTTLをリフレッシュ
    const response = NextResponse.json(items);
    await refreshSessionTTL(sessionId, response);

    return response;
  } catch (e: any) {
    const error_code = classifyAwsError(e);
    if (error_code && SERVICE_ERROR_MAP[error_code]) {
      return NextResponse.json(
        { error_code, message: SERVICE_ERROR_MAP[error_code].message },
        { status: 500 },
      );
    }
    return NextResponse.json(
      { error_code: "ERR_API_RESPONSE", message: e?.message || "DynamoDB query failed" },
      { status: 500 },
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const userId = req.cookies.get('userId')?.value;
    const adGroup = req.cookies.get('adGroup')?.value;
    const sessionId = req.cookies.get('sessionId')?.value;
    const isValidSession = sessionId ? await validateSession(sessionId) : false;
    if (!userId || !adGroup || !sessionId || !isValidSession) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    
    const { division_ids } = await req.json();
    if (!Array.isArray(division_ids) || division_ids.length === 0) {
      return NextResponse.json(
        { error_code: "ERR_API_RESPONSE", message: "division_ids must be a non-empty array" },
        { status: 400 },
      );
    }

    const results: any[] = [];
    for (const id of division_ids) {
      const cmd = new QueryCommand({
        TableName: TABLE_NAME,
        KeyConditionExpression: "division_id = :id",
        ExpressionAttributeValues: { ":id": { S: id } },
      });
      const res = await client.send(cmd);
      results.push(...(res.Items || []).map((it) => unmarshall(it)));
    }

    // ユーザーが操作したのでTTLをリフレッシュ
    const response = NextResponse.json(results);
    await refreshSessionTTL(sessionId, response);

    return response;
  } catch (e: any) {
    const error_code = classifyAwsError(e);
    if (error_code && SERVICE_ERROR_MAP[error_code]) {
      return NextResponse.json(
        { error_code, message: SERVICE_ERROR_MAP[error_code].message },
        { status: 500 },
      );
    }
    return NextResponse.json(
      { error_code: "ERR_API_RESPONSE", message: e?.message || "DynamoDB query failed" },
      { status: 500 },
    );
  }
}