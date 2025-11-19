import React from "react";
import ReactMarkdown from "react-markdown";

interface MessageBubbleProps {
  role: "user" | "assistant";
  content: string;
}

const MessageBubble: React.FC<MessageBubbleProps> = ({ role, content }) => (
  <div className={`flex ${role === "user" ? "justify-end" : "justify-start"}`}>
    <div
      className={`p-3 rounded-lg text-sm break-words max-w-[75%] ${
        role === "user"
          ? "bg-blue-100 text-right rounded-br-none"
          : "bg-white text-left rounded-bl-none"
      }`}
    >
      {role === "assistant" ? (
        <ReactMarkdown>{content}</ReactMarkdown>
      ) : (
        content
      )}
    </div>
  </div>
);

export default MessageBubble;