import { redis } from "./redisClient";
import { NextResponse } from "next/server";

export async function validateSession(sessionId: string): Promise<boolean> {
  try {
    console.log('セッション検証開始');
    const exists = await redis.exists(`session:${sessionId}`);
    console.log('Redis接続確認完了');
    if (!exists) {
      console.log('セッションが存在しません:', sessionId);
      return false;
    }
    console.log('セッション検証成功');
    return true;
  } catch (err) {
    console.error('セッション検証エラー:', err);
    return false;
  }
}

export async function refreshSessionTTL(sessionId: string, response?: NextResponse): Promise<boolean> {
  try {
    console.log('セッションリフレッシュ開始');
    // セッションが存在するか確認
    const exists = await redis.exists(`session:${sessionId}`);
    if (!exists) {
      console.log('セッションが存在しません:', sessionId);
      return false;
    }

    // 最終アクセス時刻を更新（hash構造で保持）
    await redis.hset(`session:${sessionId}`, 'last_access_time', new Date().toISOString());
    // TTLをリセット
    await redis.expire(`session:${sessionId}`, 1810); // 1800秒 = 30分

    // Cookieの有効期限を延長（responseが渡された場合）
    if (response) {
      const newExpires = new Date(Date.now() + 30 * 60 * 1000); // 30分後
      // sessionIdのCookieのみ有効期限を延長（タイムアウト検知用）
      response.cookies.set({
        name: 'sessionId',
        value: sessionId,
        sameSite: 'lax',
        expires: newExpires
      });
    }

    console.log('セッションリフレッシュ成功:', sessionId);
    return true;
  } catch (err) {
    console.error('セッションリフレッシュエラー:', err);
    return false;
  }
}