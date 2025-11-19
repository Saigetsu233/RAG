// src/api/chat/route.ts

import { NextRequest, NextResponse } from "next/server";
import { LambdaClient, InvokeCommand } from "@aws-sdk/client-lambda";

const lambda = new LambdaClient({
  region: "ap-northeast-1",
});

export async function POST(req: NextRequest) {
  try {
    const { message, conversation_id, sentence_id } = await req.json();
    const payload = {
      conversation_id: conversation_id,
      messages: [
        {
          id: sentence_id,
          role: "user",
          content: message,
          creat_time: new Date().toISOString(),
        },
      ],
    };


    const command = new InvokeCommand({
      FunctionName: "arn:aws:lambda:ap-northeast-1:891377106181:function:testchat",
      Payload: Buffer.from(JSON.stringify(payload)),
    });

    const response = await lambda.send(command);

    if (!response.Payload) {
      return NextResponse.json({ error: "Lambda response is empty" }, { status: 500 });
    }

    const raw = Buffer.from(response.Payload).toString("utf-8");
    const parsed = JSON.parse(raw);
    const inner = typeof parsed.body === "string" ? JSON.parse(parsed.body) : parsed.body;
    const status = parsed.statusCode

    return NextResponse.json(inner, { status: status });
  } catch (err: any) {
    console.error("Lambda error:", err);
    return NextResponse.json({ error: "Lambda invocation failed" }, { status: 500 });
  }
}
