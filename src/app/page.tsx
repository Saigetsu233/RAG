"use client";

import React, { useState, useRef, useEffect } from "react";
import { v4 as uuidv4 } from "uuid";
import ChatSidebar from "./components/ChatSidebar";
import ChatWindow from "./components/ChatWindow";
import ChatInput from "./components/ChatInput";
import ErrorDialog from "./components/ErrorDialog";
import SessionTimeoutDialog from "./components/SessionTimeoutDialog";
import {
  validateInput,
  handleError,
  sendMessageToApi,
  sendFeedbackToApi,
  handleApiResponse,
  handleException,
} from "./lib/commonHandler";

interface Reference {
  display_name: string;
  display_url: string;
  display_title: string;
}
interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  reference?: Reference[];
  create_time: number;
  feedback?: number;
  noFeedback?: boolean;
  quickReplies?: { label: string; nextDivisionId: string }[];
  feedbackShown?: boolean;
  isDivision?: boolean;
  isKnowledgeChoice?: boolean;
  isShowFeedback?: boolean;
  isCheckQaMessage?: boolean; // checkqaqueryのメッセージを識別するためのフラグ
}

export default function Home() {
  const [input, setInput] = useState("");
  const [chat, setChat] = useState<Message[]>([]);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const [dots, setDots] = useState("");
  const [isThinking, setIsThinking] = useState(false);
  const [isCheckQaThinking, setIsCheckQaThinking] = useState(false); // checkqaqueryの思考状態
  const [isConversationThinking, setIsConversationThinking] = useState(false); // conversationの思考状態
  const [conversation_id, setConversationId] = useState(() => uuidv4());
  const [sessionTitle, setSessionTitle] = useState("新しい会話");
  const [divisions, setDivisions] = useState<
    Record<string, { division_text?: string; items: { label: string; next: string }[] }>
  >({});

  function buildDivisionMap(arr: any[]) {
    const m: Record<string, { division_text?: string; items: { label: string; next: string }[] }> = {};
    for (const n of arr || []) {
      if (!n || !n.division_id) continue;
      const items = (n.menuitems || []).map((x: any) => ({
        label: x.label_text,
        next: x.next_division_id,
      }));
      m[n.division_id] = { division_text: n.division_text, items };
    }
    return m;
  }

  const [errorDialog, setErrorDialog] = useState<{ message: string; code?: string } | null>(null);

  const handleNewChat = () => {
    setSessionTitle("新しい会話");
    setConversationId(uuidv4());
    setChat([]);
  };

  const handleFeedbackSubmit = async (messageId: string, choice: string, isShowFeedback?: boolean) => {
    const feedback: number = choice === "yes" ? 1 : choice === "no" ? 2 : Number(choice);
    try {
      await sendFeedbackToApi({ conversation_id, message_id: messageId, feedback });

      setChat((prev) =>
        prev.map((msg) =>
          msg.id === messageId ? { ...msg, feedback,
             feedbackShown: isLastAssistantMessage(messageId, prev),
            isShowFeedback: isShowFeedback } : {...msg, isShowFeedback: isShowFeedback}
        )
      );
    } catch (err: any) {

      if (err?.status === 401) {
        window.location.href = "/saml/login";
        return;
      }
      const msg = await handleException(err, "Feedback送信失敗");
      setErrorDialog({ message: msg, code: (err as any)?.code });
    }
  };

  function isLastAssistantMessage(id: string, chat: Message[]) {
    const assistants = chat.filter((m) => m.role === "assistant");
    return assistants.length > 0 && assistants.at(-1)?.id === id;
  }

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chat]);

  useEffect(() => {
    const firstUserMsg = chat.find((msg) => msg.role === "user")?.content;
    if (!firstUserMsg) return;
    const pureTitle = firstUserMsg.slice(0, 15).replace(/\n/g, "") || "新しい会話";
    setSessionTitle(pureTitle);
  }, [chat]);

  useEffect(() => {
    if (!isThinking) return;
    const interval = setInterval(() => setDots((prev) => (prev === "..." ? "" : prev + ".")), 500);
    return () => clearInterval(interval);
  }, [isThinking]);

  useEffect(() => {
    if (chat.length > 0) return;
    (async () => {
      try {
        const res = await fetch("/api/v2/knowledge", { cache: "no-store" });
        if (res.status === 401) {
          window.location.href = "/saml/login";
          return;
        }
        const data = await handleApiResponse(res);
        if ((window as any).startSessionCheck) {
          (window as any).startSessionCheck();
        }

        const map = buildDivisionMap(Array.isArray(data) ? data : []);
        setDivisions(map);

        const root = map["praise_lps_0"];
        if (root) {
          setChat([
            {
              id: uuidv4(),
              role: "assistant",
              content: root.division_text || "",
              quickReplies: root.items.map((it) => ({ label: it.label, nextDivisionId: it.next })),
              create_time: Math.floor(Date.now() / 1000),
              noFeedback: true,
              isDivision: true,
            },
          ]);
        }
      } catch (e) {
        const msg = await handleException(e, "Divisionロード失敗");
        setErrorDialog({ message: msg, code: (e as any)?.code });
      }
    })();
  }, [chat.length]);

  const handleSend = async () => {
    const currentConvId = conversation_id;
    const validationResult = validateInput(input);
    if (!validationResult.isValid) {
      setErrorDialog(
        await handleError(
          validationResult.errorCode!,
          validationResult.message!,
          validationResult.details
        ).then((msg) => ({ message: msg, code: validationResult.errorCode }))
      );
      return;
    }
    const sentence_id = uuidv4();
    const userMessage: Message = {
      id: sentence_id,
      role: "user",
      content: input.trim(),
      create_time: Math.floor(Date.now() / 1000),
    };
    setChat((prev) => [...prev, userMessage]);
    setInput("");
    setIsThinking(true);
    setIsCheckQaThinking(true); // checkqaqueryの思考状態を設定

    try {
      // 最初のステップ：checkqaquery APIを呼び出す
      const checkQaRes = await sendMessageToApi("/api/v2/checkqaquery", {
        messages: [...chat, userMessage].filter((msg) => msg.role === "user" && !msg.isKnowledgeChoice),
        conversation_id: currentConvId,
      });
      
      if (checkQaRes.status === 401) {
        window.location.href = "/saml/login";
        return;
      }
      
      let checkQaData;
      try {
        checkQaData = await handleApiResponse(checkQaRes);
      } catch (e) {
        setIsThinking(false);
        setIsCheckQaThinking(false);
        const msg = await handleException(e);
        setErrorDialog({ message: msg, code: (e as any)?.code });
        return;
      }

      // checkqaqueryの結果を表示
      const checkQaMessageId = uuidv4();
      const checkQaMessage: Message = {
        id: checkQaMessageId,
        role: "assistant",
        content: checkQaData.intent_result_message || checkQaData.message || "Check QA completed",
        create_time: Math.floor(Date.now() / 1000),
        isCheckQaMessage: true, // これがcheckqaqueryのメッセージであることを示す
        isShowFeedback: false, // checkqaqueryのメッセージにはフィードバックを表示しない
      };
      
      // チャット状態を更新：checkqaの思考を停止し、conversationの思考を開始
      setIsCheckQaThinking(false);
      setIsConversationThinking(true);
      
      setChat((prev) => [...prev, checkQaMessage]);

      // 2番目のステップ：conversation APIを呼び出す
      const res = await sendMessageToApi("/api/v2/conversation", {
        messages: [...chat, userMessage].filter((msg) => msg.role === "user" && !msg.isKnowledgeChoice),
        conversation_id: currentConvId,
      });
      
      if (res.status === 401) {
        window.location.href = "/saml/login";
        return;
      }
      
      let data;
      try {
        data = await handleApiResponse(res);
      } catch (e) {
        setIsThinking(false);
        setIsConversationThinking(false);
        const msg = await handleException(e);
        setErrorDialog({ message: msg, code: (e as any)?.code });
        return;
      }

      const fullText = data.message || "";
      const references = data.reference || [];
      const assistanMessageId = data.message_id || uuidv4();

      // すべての思考プロセスを完了
      setIsThinking(false);
      setIsConversationThinking(false);

      if (conversation_id === currentConvId) {
        setChat((prev) => [
          ...prev,
          {
            id: assistanMessageId,
            role: "assistant",
            content: fullText,
            reference: references,
            create_time: Math.floor(Date.now() / 1000),
          },
        ]);
      }
    } catch (err) {
      setIsThinking(false);
      setIsCheckQaThinking(false);
      setIsConversationThinking(false);
      const msg = await handleException(err);
      setErrorDialog({ message: msg, code: (err as any)?.code });
    }
  };

  const handleQuickReply = (label: string, nextDivisionId: string) => {
    const now = Math.floor(Date.now() / 1000);

    const userMsg: Message = { 
      id: uuidv4(), 
      role: "user", 
      content: label, 
      create_time: now,
      isKnowledgeChoice: true
    };
    setChat((prev) => [...prev, userMsg]);

    const node = divisions[nextDivisionId];
    const aiMsg: Message = {
      id: uuidv4(),
      role: "assistant",
      content: node?.division_text || "",
      quickReplies: (node?.items || []).map((it) => ({ label: it.label, nextDivisionId: it.next })),
      create_time: now,
      noFeedback: true,
      isDivision: true,
    };
    setChat((prev) => [...prev, aiMsg]);
  };

  return (
    <div className="h-screen w-screen flex">
      <ChatSidebar onNewChat={handleNewChat} disabled={isThinking} />
      <div className="flex-1 flex flex-col bg-gray-50">
        <ChatWindow
          chat={chat}
          isThinking={isThinking || isCheckQaThinking || isConversationThinking}
          dots={dots}
          messagesEndRef={messagesEndRef}
          handleFeedbackSubmit={handleFeedbackSubmit}
          onQuickReply={handleQuickReply}
        />
        <div className="px-4 pt-4 pb-4">
          <ChatInput input={input} setInput={setInput} onSend={handleSend} isThinking={isThinking} />
        </div>
      </div>
      {errorDialog && (
        <ErrorDialog
          message={errorDialog.message}
          code={errorDialog.code}
          onClose={() => setErrorDialog(null)}
        />
      )}
      <SessionTimeoutDialog />
    </div>
  );
}