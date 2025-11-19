import React, { useState } from "react";

import { GOODACTION, FEEDBACKLIST } from "../contexts/feedbackContext"

interface FeedbackBubbleProps {
  feedbackState: "pending" | "submitted";
  feedbackValue?: number;
  feedbackShown?: boolean;
  onSubmit: (choice: string) => void;
}

const FeedbackBubble: React.FC<FeedbackBubbleProps> = ({
  feedbackState,
  feedbackValue,
  feedbackShown,
  onSubmit,
}) => {
  const [submitting, setSubmitting] = useState(false);

  let renderType: "init" | "submitted" | "hidden" = "init";
  let message = "";

  if (feedbackState === "submitted") {
    if (!feedbackShown) {
      renderType = "hidden";
    } else {
      renderType = "submitted";
      message =
        feedbackValue === 1
          ? "ご回答ありがとうございました。またのご利用お待ちしております。他にご質問がありましたら、[新しい会話]を押してから入力してください。"
          : "ご協力ありがとうございました。他にご質問がありましたら、[新しい会話]を押してから入力してください。";
    }
  }

  if (renderType === "hidden") return null;

  const handleClick = async (choice: string) => {
    if (renderType !== "init" || submitting) return;
    setSubmitting(true);
    await onSubmit(choice);
    setSubmitting(false);
  };

    const handleBtnClick = async (choice: string) => {
    setSubmitting(true);
    await onSubmit(choice);
    setSubmitting(false);
  };

  return (
    <div className="min530 bg-yellow-100 text-gray-800 p-3 rounded-lg text-sm mt-2 max-w-[75%]  break-words">
      {renderType === "init" && (
        <>
          <div>今回の回答は問題解決に役立ちましたか？</div>
          <div className="mt-2 space-x-3">
            <button
              className="bg-green-500 text-white px-3 py-1 rounded disabled:opacity-50"
              disabled={submitting}
              onClick={() => handleClick("yes")}
            >
              はい
            </button>
            <button
              className="bg-red-500 text-white px-3 py-1 rounded disabled:opacity-50"
              disabled={submitting}
              onClick={() => handleClick("no")}
            >
              いいえ
            </button>
          </div>
        </>
      )}
      {renderType === "submitted" && <div>
        {feedbackValue !== undefined && (feedbackValue === GOODACTION || FEEDBACKLIST.includes(feedbackValue)) ? message :feedbackValue !== undefined && feedbackValue === 2?
            <div>
              <div>解決できなかった理由を教えてください。今後の改善の参考にさせていただきます。</div>
              <button onClick={() => handleBtnClick("21")} className="w500 text-left whitespace-normal px-3 py-2 rounded-lg bg-white/80 hover:bg-white border border-gray-300 text-gray-800" title="praise_lps_0_1">
              回答内容が誤っていたり、不足していた
              </button>
              <button onClick={() => handleBtnClick("22")} className="w500 text-left whitespace-normal px-3 py-2 rounded-lg bg-white/80 hover:bg-white border border-gray-300 text-gray-800" title="praise_lps_0_2">
              欲しい情報と違っていた（参照したマニュアルが適切ではなかった）
              </button>
              <button onClick={() => handleBtnClick("23")} className="w500 text-left whitespace-normal px-3 py-2 rounded-lg bg-white/80 hover:bg-white border border-gray-300 text-gray-800" title="praise_lps_0_3">
              内容は正しいが表現や説明がわかりにくかった
              </button>
              <button onClick={() => handleBtnClick("24")} className="w500 text-left whitespace-normal px-3 py-2 rounded-lg bg-white/80 hover:bg-white border border-gray-300 text-gray-800" title="praise_lps_0_3">
              その他（上記選択肢にない場合）
              </button>
            </div>:"ご協力ありがとうございました。他にご質問がありましたら、[新しい会話]を押してから入力してください。" }
      </div>}
    </div>
  );
};

export default FeedbackBubble;