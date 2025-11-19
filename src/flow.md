flowchart TD
  %% ① 起動フロー（画面起動時 = 新しい会話／最初のAPIで401ならSSO）
  subgraph A[① 起動フロー]
    A0(["ページ読み込み（画面が開く）"]) --> A1["状態初期化<br/>処理: conversation_id=uuidv4(), chat=[], sessionTitle=&quot;新しい会話&quot;, isThinking=false, dots=&quot;&quot;, divisions={}"]
    A1 --> A2["知識ツリーを取得（初期メニュー取得）<br/>API: GET /api/v2/knowledge (cache:no-store)"]

    %% 正常
    A2 -- 200 OK --> A3["応答処理 → divisions 構築<br/>処理: handleApiResponse → buildDivisionMap → setDivisions"]
    A3 --> A4{{"ルート 'praise_lps_0' は存在？"}}
    A4 -- あり --> A5["初期案内メッセージを表示（案内＋選択肢）<br/>処理: setChat に assistant 追加（division_text, quickReplies, noFeedback=true, isDivision=true）"]
    A4 -- なし --> A6["初期メッセージなしそのままIdle"]
    A5 --> A7(["Idle 状態へ（待機）"])

    %% 認証
    A2 -- 401 未認証 --> A8(["SSOへ遷移<br/>API: /saml/login"])

    %% エラー系
    A2 -. fetch/通信/パース例外 .-> A9["エラー表示<br/>処理: handleException(&quot;Divisionロード失敗&quot;) → setErrorDialog"]
  end

  %% ② メッセージ送信フロー（入力→会話API→描画）
  subgraph B[② メッセージ送信フロー]
    B0(["ユーザーが送信をクリック"]) --> B1["入力チェック<br/>処理: validateInput(input)"]
    B1 -- 無効 --> B2["入力エラーの記録と通知<br/>API: handleError → POST /api/v2/log → ErrorDialog"]
    B1 -- 有効 --> B3["ユーザーメッセージを作成し追加<br/>処理: setChat+=user, setInput(&quot;&quot;), isThinking=true"]
    B3 --> B4["会話APIへ送信（※ユーザー発話のみ送る）<br/>API: POST /api/v2/conversation<br/>Body: &#123; messages: (role==user), conversation_id &#125;"]
    B4 -- 401 未認証 --> B11(["SSOへ遷移<br/>API: /saml/login"])
    B4 -- 200 OK --> B5["応答解析<br/>処理: handleApiResponse（失敗時はエラー表示＆isThinking=false）"]
    B5 --> B6["応答データ反映<br/>処理: message, reference, message_id を抽出 → isThinking=false"]
    B6 --> B7{{"conversation_id が送信時と一致？"}}
    B7 -- 一致 --> B8["AI 応答を追加表示<br/>処理: setChat+=assistant（content, reference）"]
    B7 -- 不一致 --> B9["古い応答を無視（非表示）"]
    B3 -. アニメーション .-> B10["考え中UI<br/>処理: dots &quot;...&quot; ループ表示（isThinking=true時）"]
  end

  %% ③ クイックリプライ（選択肢ボタン；フロントのみ）
  subgraph C[③ クイックリプライ]
    C0(["選択肢（quick reply）クリック"]) --> C1["選択内容をユーザー発話として追加<br/>処理: setChat += user(label)"]
    C1 --> C2["次ノードを取得（ツリー進行）<br/>処理: divisions[nextDivisionId]"]
    C2 --> C3["案内メッセージ＋次の選択肢を表示<br/>処理: setChat+=assistant（content=node.division_text, quickReplies=node.items, noFeedback=true, isDivision=true）<br/>※APIコールなし（フロントのみで展開）"]
  end

  %% ④ 新しい会話（サイドバー）
  subgraph D[④ サイドバーで新しい会話を開始]
    D0(["『新しい会話』ボタン"]) --> D1["会話状態をリセット<br/>処理: setSessionTitle(&quot;新しい会話&quot;), setConversationId(uuidv4()), setChat([])"]
    D1 --> D2["（Aの首回りuseEffectが再発火）知識ツリーを再取得<br/>API: GET /api/v2/knowledge (cache:no-store)"]
    D2 -- 401 未認証 --> D3(["SSOへ遷移<br/>API: /saml/login"])
    D2 -- 200 OK --> D4["初期案内メッセージを表示<br/>処理: divisions から root → setChat+=assistant"]
    D4 --> D5(["Idle"])
  end

  %% ⑤ フィードバック送信（はい/いいえ）
  subgraph E[⑤ フィードバック送信]
    E0(["『はい / いいえ』クリック"]) --> E1["評価値を確定<br/>定義: はい=1, いいえ=2"]
    E1 --> E2["フィードバック送信<br/>API: POST /api/v2/feedback &#123; conversation_id, message_id, feedback &#125;"]
    E2 -- 401 未認証 --> E7(["SSOへ遷移<br/>API: /saml/login"])
    E2 -- 200 OK --> E3["結果反映<br/>処理: 該当メッセージの feedback を更新 + 最終アシスト発話のみ feedbackShown=true"]
    E3 -. 例外/通信エラー .-> E5["エラー表示<br/>処理: handleException(&quot;Feedback送信失敗&quot;) → setErrorDialog"]
  end