import React from "react";
import { LuSend } from "react-icons/lu";

interface ChatInputProps {
  input: string;
  setInput: (val: string) => void;
  onSend: () => void;
  isThinking: boolean;
}

const ChatInput: React.FC<ChatInputProps> = ({ input, setInput, onSend, isThinking }) => (
  <div className="max-w-4xl mx-auto w-full bg-white rounded-2xl shadow-md border border-gray-200 px-6 py-4 flex items-center gap-4">
    <input
      value={input}
      onChange={(e) => setInput(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === "Enter" && !e.shiftKey) {
          e.preventDefault();
          if (input.trim() === "") return;
          onSend();
        }
      }}
      placeholder="質問を入力してください..."
      disabled={isThinking}
      className="flex-1 outline-none bg-transparent text-sm disabled:cursor-not-allowed"
    />
    <button
      onClick={onSend}
      disabled={isThinking || input.trim().length === 0}
      className={`text-white text-sm px-4 py-2 rounded bg-blue-500 hover:bg-blue-600 transition flex items-center gap-2 ${
        isThinking || input.trim().length === 0 ? "opacity-50 cursor-not-allowed" : ""
      }`}
    >
      <LuSend className="w-4 h-4" />
      <span>送信</span>
    </button>
  </div>
);

export default ChatInput;