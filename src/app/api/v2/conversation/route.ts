// src/app/api/v2/conversation/route.ts
import { NextRequest, NextResponse } from "next/server";
import { validateSession, refreshSessionTTL } from "@/app/lib/sessionManager";

// Apigee URL
const APIGEE_PROXY_URL = `${process.env.APIGEE_PROXY_URL!}conversation`;
const API_KEY = process.env.API_KEY!;
const API_SECRET = process.env.API_SECRET!;

export async function POST(req: NextRequest) {
  try {
    // check if userId if in cookies
    const userId = req.cookies.get('userId')?.value;
    const adGroup = req.cookies.get('adGroup')?.value;
    const sessionId = req.cookies.get('sessionId')?.value;
    const isValidSession = sessionId ? await validateSession(sessionId) : false;
    if (!userId || !adGroup || !sessionId || !isValidSession) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // リクエストBodyを取得
    const { messages, conversation_id } = await req.json();

    const payload = {
      conversation_id,
      messages,
    };

    // Apigee認証ヘッダ
    const auth = Buffer.from(`${API_KEY}:${API_SECRET}`).toString("base64");

    // Apigeeに転送
    const res = await fetch(APIGEE_PROXY_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Basic ${auth}`,
        "X-User-Id": `${userId}`,
        "X-Ad-Group": `${adGroup}`,
      },
      body: JSON.stringify(payload),
    });

    // ユーザーが操作したのでTTLをリフレッシュ
    if (res.ok) {
      await refreshSessionTTL(sessionId);
    }

    const data = await res.json();
    return NextResponse.json(data, { status: res.status });
  } catch (err: any) {
    console.error("Apigee call failed:", err);
    return NextResponse.json({ error: "Apigee call failed" }, { status: 500 });
  }
}