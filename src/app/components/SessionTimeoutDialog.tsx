"use client";
import { useEffect, useState } from "react";

interface SessionTimeoutDialogProps {
  checkInterval?: number; // Cookie チェック間隔（ミリ秒）
  onApiSuccess?: () => void; // API成功時のコールバック
}

export default function SessionTimeoutDialog({
  checkInterval = 5000, // 5秒ごとにチェック
}: SessionTimeoutDialogProps) {
  const [visible, setVisible] = useState(false);
  const [shouldStartChecking, setShouldStartChecking] = useState(false);

  // 外部からセッションチェックを開始するための関数をグローバルに公開
  useEffect(() => {
    (window as any).startSessionCheck = () => {
      setShouldStartChecking(true);
    };

    return () => {
      delete (window as any).startSessionCheck;
    };
  }, []);

  useEffect(() => {
    if (!shouldStartChecking) return;

    // Cookie の存在をチェックする関数
    const checkSessionCookie = () => {
      const cookies = document.cookie.split(';');
      const sessionIdExists = cookies.some(cookie => 
        cookie.trim().startsWith('sessionId=')
      );

      if (!sessionIdExists) {
        console.warn('セッションCookieが見つかりません - タイムアウトダイアログを表示');
        setVisible(true);
        return false;
      }

      return true;
    };

    // 定期的にCookieをチェック
    const interval = setInterval(() => {
      if (!checkSessionCookie()) {
        clearInterval(interval); // セッション切れが検出されたらチェック停止
      }
    }, checkInterval);

    return () => clearInterval(interval);
  }, [checkInterval, shouldStartChecking]);

  if (!visible) return null;

  return (
    <div className="fixed inset-0 flex items-center justify-center bg-black bg-opacity-50 z-50">
      <div className="bg-white rounded-lg shadow-lg p-6 w-96 text-center">
        <h2 className="text-lg font-bold mb-4">
          登録期限が過ぎました、もう一度ログインしてください
        </h2>
        <button
          className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700"
          onClick={() => (window.location.href = "/saml/login")}
        >
          SSOでログイン
        </button>
      </div>
    </div>
  );
} 