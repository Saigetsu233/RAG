import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

type Level = "info" | "warn" | "error";
type LogPayload = {
  errorCode?: string;
  message: string;
  details?: any;
  level?: Level;
  client_ts?: string;
  url?: string;
  ua?: string;
};

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as LogPayload;
    const level: Level = body.level ?? "error";

    const entry = {
      level,
      errorCode: body.errorCode ?? "",
      message: body.message ?? "",
      details: body.details ?? {},
      url: body.url ?? req.headers.get("referer") ?? "",
      ua: body.ua ?? req.headers.get("user-agent") ?? "",
      ip:
        req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
        req.headers.get("x-real-ip") ??
        "",
      env: process.env.NODE_ENV,
      server_ts: new Date().toISOString(),
      client_ts: body.client_ts ?? null,
    };

    const line = `[FE-LOG] ${JSON.stringify(entry)}`;
    if (level === "error") console.error(line);
    else if (level === "warn") console.warn(line);
    else console.log(line);

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[/api/v2/log] invalid payload", err);
    return NextResponse.json({ ok: false, error: "INVALID_JSON" }, { status: 400 });
  }
}

export async function GET() {
  return NextResponse.json({ ok: false, error: "METHOD_NOT_ALLOWED" }, { status: 405 });
} 