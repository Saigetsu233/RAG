
export function renderSSOErrorPage(code: string, detail: string, id: string) {
    return `
    <!DOCTYPE html>
    <html lang="ja">
    <head>
        <meta charset="UTF-8" />
        <title>ログインに失敗しました - Praise</title>
        <style>
            body {
                margin: 0;
                height: 100vh;
                display: flex;
                justify-content: center;
                align-items: center;
                background-color: #fbf9fa;
            }
            .container {
                padding: 20px;
                text-align: center;
                background-color: #fff;
                border-radius: 20px;
            }
        </style>
    </head>
    <body>
        <div class="container">
            <h1 style="text-align: left; font-size: 14px ;color: black;">エラー</h1>
            <p style="text-align: left; font-size: 12px;">予期しないエラーが発生しました。もう一度お試しください。</p>
            <p style="text-align: left; font-size: 12px;">詳細: ${code} ${detail}</p>
            <p style="text-align: left; font-size: 12px;">id: ${id}</p>
            <a href="/saml/login"
            style="display:inline-block; margin-top:20px; padding:10px 20px; font-size: 12px; background:#0070f3; color:white; text-decoration:none; border-radius:4px;">
            SSOでログイン</a>
        </div>
    </body>
    </html>
    `;
}