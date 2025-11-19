// src/components/ErrorDialog.tsx
import React from "react";

interface ErrorDialogProps {
  message: string;
  code?: string; 
  onClose: () => void;
}

const ErrorDialog: React.FC<ErrorDialogProps> = ({ message, code, onClose }) => {
  return (
    <div className="fixed inset-0 bg-gray-100/5 backdrop-blur-[1px] flex justify-center items-center z-50">
      <div className="bg-white p-6 rounded-xl shadow-2xl w-80 border border-gray-300">
        <h2 className="text-lg font-semibold mb-4 text-gray-700">エラー</h2>
        <p className="text-sm text-gray-700 whitespace-pre-wrap">{message}</p>
        {code && (
          <p className="mt-2 text-xs text-gray-500">
            code: <span className="font-mono">{code}</span>
          </p>
        )}
        <div className="flex justify-end mt-4">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-blue-500 text-white text-sm rounded hover:bg-blue-600 transition"
          >
            閉じる
          </button>
        </div>
      </div>
    </div>
  );
};

export default ErrorDialog;