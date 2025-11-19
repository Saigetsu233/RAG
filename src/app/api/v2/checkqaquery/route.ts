// src/app/api/v2/checkqaquery/route.ts
import { Agent } from "https"
import { NextRequest, NextResponse } from "next/server";
import { validateSession, refreshSessionTTL } from "@/app/lib/sessionManager";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  try {
    // cookieからuserIdをチェック
    const userId = req.cookies.get('userId')?.value;
    const adGroup = req.cookies.get('adGroup')?.value;
    const sessionId = req.cookies.get('sessionId')?.value;
    const isValidSession = sessionId ? await validateSession(sessionId) : false;
    if (!userId || !adGroup || !sessionId || !isValidSession) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // リクエストBodyを取得
    const { messages, conversation_id } = await req.json();

    const forwardBody = {
      conversation_id,
      messages,
      user_id: userId,
      ad_group: adGroup,
    };

    const httpsAgent = new Agent({
      rejectUnauthorized: false,
    })

    const baseUrl = process.env.PRAISE_BACKEND_URL!.endsWith('/') ? process.env.PRAISE_BACKEND_URL! : process.env.PRAISE_BACKEND_URL! + '/';
    const checkQaApiUrl = new URL('poj/praise/v1/checkqaquery', baseUrl).toString();
    console.info('[checkqa]url', checkQaApiUrl)

    // バックエンドに送信
    const res = await fetch(checkQaApiUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-User-Id": `${userId}`,
        "X-Ad-Group": `${adGroup}`,
      },
      body: JSON.stringify(forwardBody),
      agent: httpsAgent,
    } as any);

    // ユーザーが操作したのでTTLをリフレッシュ
    if (res.ok) {
      await refreshSessionTTL(sessionId);
    }

    const data = await res.json();
    return NextResponse.json(data, { status: res.status });
  } catch (err: any) {
    console.error("バックエンド呼び出し失敗:", err);
    return NextResponse.json({ error: "バックエンド呼び出し失敗" }, { status: 500 });
  }
}