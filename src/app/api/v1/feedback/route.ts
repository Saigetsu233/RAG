// src/api/feedback/route.ts

import { NextRequest, NextResponse } from "next/server";
import { LambdaClient, InvokeCommand } from "@aws-sdk/client-lambda";

const lambda = new LambdaClient({
  region: "ap-northeast-1",
});

export async function POST(req: NextRequest) {
  try {
    const { conversation_id, message_id, role, feedback } = await req.json();

    if (!conversation_id || !message_id || !feedback) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 }
      );
    }

    const payload = {
      conversation_id,
      message_id,
      feedback,
    };

    const command = new InvokeCommand({
      FunctionName: "arn:aws:lambda:ap-northeast-1:891377106181:function:testchat",
      Payload: Buffer.from(JSON.stringify(payload)),
    });

    const response = await lambda.send(command);

    if (!response.Payload) {
      return NextResponse.json(
        { error: "Lambda response is empty" },
        { status: 500 }
      );
    }

    const raw = Buffer.from(response.Payload).toString("utf-8");
    const parsed = JSON.parse(raw);
    const inner = typeof parsed.body === "string" ? JSON.parse(parsed.body) : parsed.body;
    const status = parsed.statusCode || 200;

    return NextResponse.json(inner, { status });
  } catch (err: any) {
    console.error("Feedback API error:", err);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}