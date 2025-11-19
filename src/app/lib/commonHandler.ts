import { show_error, SERVICE_ERROR_MAP } from "@/error";

export function validateInput(input: string): {
  isValid: boolean;
  errorCode?: string;
  message?: string;
  details?: any;
} {
  const trimmed = input.trim();
  if (!trimmed) {
    return { isValid: false, errorCode: "ERR_INPUT_EMPTY", message: "Input is empty", details: {} };
  }
  if (trimmed.length > 3000) {
    return {
      isValid: false,
      errorCode: "ERR_INPUT_TOO_LONG",
      message: "Input too long",
      details: { length: trimmed.length },
    };
  }
  return { isValid: true };
}

export async function handleError(errorCode: string, message: string, details: any) {
  const errorDialog = show_error(errorCode);
  try {
    await fetch("/api/v2/log", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        errorCode,
        message,
        details,
        level: "error",
        url: typeof location !== "undefined" ? location.href : "",
        ua: typeof navigator !== "undefined" ? navigator.userAgent : "",
        client_ts: new Date().toISOString(),
      }),
    });
  } catch (e) {
    console.warn("[log] post failed", e);
  }
  return errorDialog;
}


export async function sendMessageToApi(url: string, payload: any): Promise<Response> {
  return await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

function safeGetHeader(res: any, name: string): string | undefined {
  const h = res?.headers;
  if (!h) return undefined;
  if (typeof h.get === "function") return h.get(name) ?? undefined;
  if (typeof h === "object") return h[name] ?? h[name?.toLowerCase?.()] ?? undefined;
  return undefined;
}

export async function handleApiResponse(res: Response): Promise<any> {
  if (!(res instanceof Response)) {
    const err = new Error("handleApiresponse expects a Response object");
    (err as any).hint ="誰かがError/other objectをhandleApiresponseに送った"
    console.error("[handleApiresponse] not Response param:", res);
    console.trace();
    throw err;
  }
  const ct = safeGetHeader(res, "content-type") || "";
  const text = await res.text();

  let payload: any = null;
  if (ct.includes("application/json")) {
    try { payload = text ? JSON.parse(text) : {}; } catch { /* ignore */ }
  } else {
    if (!payload) {
      try { payload = text ? JSON.parse(text) : {}; } catch { /* ignore */ }
    }
  }

  if (!res.ok) {
    const code = payload?.error_code as string | undefined;
    if (code && SERVICE_ERROR_MAP[code]) {
      const err = new Error(SERVICE_ERROR_MAP[code].message);
      (err as any).code = code;
      (err as any).status = res.status;
      (err as any).details = payload ?? text;
      throw err;
    }
    const err = new Error(`API response not ok: ${res.status}`);
    (err as any).status = res.status;
    (err as any).details = payload ?? text;
    throw err;
  }

  return payload ?? { ok: true, message: text || "Ok" };
}

export async function handleException(err: unknown, customMsg?: string) {
  let errorCode = "ERR_UNKNOWN";
  let message = customMsg || "Uncaught error";
  let details: any = {};

  if (err instanceof Error) {
    const codeInErr = (err as any).code as string | undefined;
    if (codeInErr && SERVICE_ERROR_MAP[codeInErr]) {
      errorCode = codeInErr;
      message = SERVICE_ERROR_MAP[codeInErr].message;
      details = { error: err.message, ...(err as any).details ? { details: (err as any).details } : {} };
    }
    else if (err.message.includes("Failed to fetch") || err.message.includes("NetworkError")) {
      errorCode = "ERR_API_NETWORK";
      message = "fetch response not ok";
      details = { error: err.message };
    } else if (err.message.includes("API response not ok")) {
      errorCode = "ERR_API_NETWORK";
      message = err.message;
      details = { error: err.message, ...(err as any).details ? { details: (err as any).details } : {} };
    } else if (err.message.includes("JSON parse error")) {
      errorCode = "ERR_API_RESPONSE";
      message = "JSON parse error";
      details = { error: err.message };
    } else {
      errorCode = "ERR_UNKNOWN";
      message = "Uncaught error";
      details = { error: err.message };
    }
  } else {
    details = { error: String(err) };
  }

  return await handleError(errorCode, message, details);
}

/**
 * Feedback 送信（共通の handleApiResponse / handleException を利用する形へ）
 */
export async function sendFeedbackToApi({
  conversation_id,
  message_id,
  feedback,
}: {
  conversation_id: string;
  message_id: string;
  feedback: number;
}) {
  try {
    const res = await fetch("/api/v2/feedback", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        conversation_id,
        message_id,
        feedback,
      }),
    });

    return await handleApiResponse(res);
  } catch (err) {
    await handleException(err, "Feedback送信失敗");
    throw err;
  }
}

export async function fetchEntraLoginApi() {
  const res = await fetch('/saml/login?redirect=false', { method: "GET" });
  const data = await res.json();
  const redirectUrl : string = data.Location ?? '';
  window.location.href = redirectUrl;
}