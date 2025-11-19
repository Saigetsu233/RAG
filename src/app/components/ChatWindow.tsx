import React from "react";
import FeedbackBubble from "./FeedbackBubble";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeRaw from "rehype-raw";
import { NONEACTION , GOODACTION, BADACTION, FEEDBACKLIST} from "../contexts/feedbackContext"
import { renderDivisionText} from "@/app/lib/renderDivisionText";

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
  feedback?: number;
  feedbackShown?: boolean;
  noFeedback?: boolean;
  quickReplies?: { label: string; nextDivisionId: string }[];
  isDivision?: boolean;
  isShowFeedback?: boolean;
  isCheckQaMessage?: boolean; // checkqaqueryのメッセージを識別するためのフラグ
}

interface ChatWindowProps {
  chat: Message[];
  isThinking: boolean;
  dots: string;
  messagesEndRef: React.RefObject<HTMLDivElement | null>;
  handleFeedbackSubmit: (messageId: string, choice: string,isShowFeedback: boolean) => void;
  onQuickReply?: ( label: string, nextDivisionId: string ) => void;
  isCheckQaThinking?: boolean; // checkqaqueryの思考状態
  isConversationThinking?: boolean; // conversationの思考状態
}

const ChatWindow: React.FC<ChatWindowProps> = ({
  chat,
  isThinking,
  dots,
  messagesEndRef,
  handleFeedbackSubmit,
  onQuickReply,
  isCheckQaThinking,
  isConversationThinking,
}) => {

  const checkFeedbackShown = (feedback: number | undefined, index: number)=>{
    if(!feedback) return false
    return feedback === NONEACTION
            || feedback === BADACTION
            || (feedback === GOODACTION && index === chat.length -1)
            || (FEEDBACKLIST.includes(feedback) && index === chat.length -1 )
  }

  return <div className="flex-1 overflow-y-auto p-6 space-y-4">
    {chat.length > 0 && (
      chat.map((msg, i) => (
        <div key={i} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
          <div>
            <div
              className={`p-3 rounded-lg text-sm whitespace-pre-wrap break-all max-w-[100%] ${
                msg.role === "user" ? "bg-blue-200 text-right" : "bg-gray-200 text-left"
              }`}
            >
              {/* AIの本文 */}
              {msg.role === "assistant" ? (
                msg.isDivision ? (
                  <div className="text-sm whitespace-pre-wrap break-works">
                    {renderDivisionText(msg.content)}
                </div>
                ) : (
                <div className="text-sm break-words whitespace-normal">
                  <ReactMarkdown
                    remarkPlugins={[remarkGfm]}
                    rehypePlugins={[rehypeRaw]}
                    components={{
                      p: ({ children }) => <p className="text-sm my-1 leading-relaxed break-words">{children}</p>,
                      ul: ({ children }) => (<ul className="list-disc list-inside ml-4 mb-2">{children}</ul>),
                      li: ({ children }) => (<li className="ml-2">{children}</li>),
                      img({ src, alt }) {
                        return (
                          <img
                            src={src || ""}
                            alt={alt || ""}
                            className="max-w-full h-auto rounded-lg shadow"
                          />
                        );
                      },
                      a({ href, children }) {
                        return (
                          <a
                            href={href || "#"}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-blue-600 underline hover:text-blue-800"
                          >
                            {children}
                          </a>
                        );
                      },
                    }}
                  >
                    {msg.content}
                  </ReactMarkdown>
                </div>
                )
              ) : (
                <span>{msg.content}</span>
              )}


              {/* AIの引用リンク（あれば） */}
              {msg.role === "assistant" && Array.isArray(msg.reference) && msg.reference.length > 0 && (
                <>
                  <hr className="my-3 border-gray-400" />
                  <div className="bg-gray-300 p-2 rounded-md space-y-2 text-gray-800 text-sm">
                    <div className="text-xs text-red-600 mb-1 ml-1"> ※必ずマニュアルでの最終確認をお願いします </div>
                    {msg.reference.map((ref, j) => (
                      <div key={j}>
                        📎 <span className="font-medium">{ref.display_name}</span>
                        <a
                          href={ref.display_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="ml-6 text-blue-600 hover:text-blue-800 active:text-blue-900 transition-colors"
                          title={ref.display_title}
                        >
                          {ref.display_title && ref.display_title.length > 50
                            ? ref.display_title.slice(0, 50) + "..."
                            : ref.display_title || "参考元"}
                        </a>
                      </div>
                    ))}
                  </div>
                </>
              )}

              {/* AIメッセージ下の選択ボタン（クイックリプライ） */}
              {msg.role === "assistant" && msg.quickReplies && msg.quickReplies.length > 0 && (
                <div className="mt-3 grid gap-2">
                  {msg.quickReplies.map((qr) => (
                    <button
                      key={qr.nextDivisionId + qr.label}
                      onClick={() => onQuickReply?.(qr.label, qr.nextDivisionId)}
                      className="w-full text-left px-3 py-2 rounded-lg bg-white/80 hover:bg-white border border-gray-300 text-gray-800"
                      title={qr.nextDivisionId}
                    >
                      {qr.label}
                    </button>
                  ))}
                </div>
              )}

              {/* Feedback */}
              {msg.role === "assistant" && !msg.noFeedback && !msg.isCheckQaMessage && (
              <FeedbackBubble
                feedbackState={typeof msg.feedback === "number" ? "submitted" : "pending"}
                feedbackValue={msg.feedback}
                feedbackShown={(checkFeedbackShown(msg.feedback,i) || msg.isShowFeedback)}
                onSubmit={(choice) => {
                  if((i == chat.length -1 || isThinking) && Number(choice) !== BADACTION ){    
                    handleFeedbackSubmit(msg.id, choice , true)
                  }else {
                    handleFeedbackSubmit(msg.id, choice ,false)
                  }
                }}
              />
              )}
            </div>
          </div>
        </div>
      ))
    )}

    {/* 考え中... */}
    {(isThinking || isCheckQaThinking || isConversationThinking) && (
      <div className="flex justify-start">
        <div className="p-3 rounded-lg bg-gray-200 text-sm text-left max-w-[75%] whitespace-pre-wrap">
          🤔 考え中{dots}
        </div>
      </div>
    )}
    <div ref={messagesEndRef} />
  </div>
};

export default ChatWindow;