import React from "react";
import { LuPen } from "react-icons/lu";

export interface ChatSidebarProps {
  onNewChat: () => void;
  disabled?: boolean;
}

const ChatSidebar: React.FC<ChatSidebarProps> = ({ onNewChat, disabled = false }) => (
  <aside className="w-64 bg-white border-r border-gray-200 shadow-md p-4 flex flex-col">
    <div className="flex items-center gap-2 mb-4">
      <img src="/demoicon.png" alt="demoicon" className="w-full h-28 object-cover" />
    </div>

    <hr className="border-t border-gray-200 mb-4" />

    <button
      type="button"
      onClick={onNewChat}
      disabled={disabled}
      className={`mb-4 text-sm flex items-center justify-between w-full px-3 py-2 rounded-lg transition
        ${disabled ? "opacity-50 cursor-not-allowed" : "hover:bg-gray-100"}`}
      aria-label="新しい会話を開始"
      title={disabled ? "処理中…" : "新しい会話を開始"}
    >
      <div className="flex items-center gap-2">
        <LuPen className="text-base" />
        <span className="font-medium">新しい会話</span>
      </div>
    </button>

    <div className="flex-1" />
  </aside>
);

export default ChatSidebar;
