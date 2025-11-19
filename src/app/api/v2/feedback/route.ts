// src/api/v2/feedback/route.ts
import { Agent } from "https"
import { NextRequest, NextResponse } from "next/server";
import { validateSession, refreshSessionTTL } from "@/app/lib/sessionManager";

export const runtime = "nodejs";

const praiseBackendUrl = `${process.env.PRAISE_BACKEND_URL!}`;

export async function POST(req: NextRequest) {
  // check if userId if in cookies
  const userId = req.cookies.get('userId')?.value;
  const adGroup = req.cookies.get('adGroup')?.value;
  const sessionId = req.cookies.get('sessionId')?.value;
  const isValidSession = sessionId ? await validateSession(sessionId) : false;
  if (!userId || !adGroup || !sessionId || !isValidSession) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();

  const forwardBody = {
    ...body,
    user_id: userId,
    ad_group: adGroup,
  };

  const httpsAgent = new Agent({
    rejectUnauthorized: false,
  })

  const baseUrl = praiseBackendUrl.endsWith('/') ? praiseBackendUrl : praiseBackendUrl + '/';
  const feedbackApiUrl = new URL('poj/praise/v1/feedback', baseUrl).toString();
  console.info('[fb]url', feedbackApiUrl)

  const summarize = (o: any) => ({
    url: feedbackApiUrl,
    has_user_id: !!o.user_id,
    user_id_len: String(o.user_id ?? "").length,
    has_ad_group: !!o.ad_group,
    ad_group_len: String(o.ad_group ?? "").length,
    has_conversation_id: !!o.conversation_id,
    has_message_id: !!o.message_id,
    feedback_type: typeof o.feedback,
  });
  console.info("[fb] forward summary", summarize(forwardBody));

  try {
    const ecsRes = await fetch(feedbackApiUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-User-Id": `${userId}`,
        "X-Ad-Group": `${adGroup}`,
      },
      body: JSON.stringify(forwardBody),
      agent: httpsAgent,
    } as any);

    if (!ecsRes.ok) {
      const errorText = await ecsRes.text();
      console.error("ECS responded with error:", ecsRes.status, errorText);
      return new Response(errorText, {
        status: ecsRes.status,
        headers: { "Content-Type": "application/json" },
      });
    }

    // ユーザーが操作したのでTTLをリフレッシュ
    const ecsData = await ecsRes.json();

    if (ecsRes.ok) {
      // NextResponseでCookieを延長
      const nextResponse = NextResponse.json(ecsData, { status: ecsRes.status });
      await refreshSessionTTL(sessionId, nextResponse);

      return nextResponse;
    }

    return NextResponse.json(ecsData, {
      status: ecsRes.status,
      headers: { "Content-Type": "application/json" },
    });

  } catch (err: any) {
    console.error("Network or fetch-level error:", err);

    return new Response(JSON.stringify({
      error: "Failed to reach ECS (network)",
      details: err.message,
    }), {
      status: 502,
    });
  }
}