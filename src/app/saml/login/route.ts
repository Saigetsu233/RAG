import { NextRequest, NextResponse } from 'next/server';
import { deflateRawSync } from 'zlib';
import { v4 as uuidv4 } from 'uuid';
import { renderSSOErrorPage } from "../../lib/ssoErrorHandler";
import { logger } from '../../lib/logger';
import { validateSession } from '../../lib/sessionManager';


export async function GET(req: NextRequest) {
    try {
        const praiseWebUrl = `${process.env.PRAISE_WEB_URL!}`;
        const entraTenantId = `${process.env.ENTRA_TENANT_ID!}`;

        // check if userId if in cookies
        const userId = req.cookies.get('userId')?.value;
        const adGroup = req.cookies.get('adGroup')?.value;
        const sessionId = req.cookies.get('sessionId')?.value;
        const isValidSession = sessionId ? await validateSession(sessionId) : false;
        if (userId && adGroup && sessionId && isValidSession) {
            return NextResponse.redirect(`${praiseWebUrl}`);
        }

        const issuer = new URL('/saml/metadata/', praiseWebUrl).toString();
        const id = `_${uuidv4()}`;
        const issueInstant = new Date().toISOString();
        const samlRequestXml = `<samlp:AuthnRequest ID="${id}" Version="2.0" IssueInstant="${issueInstant}" xmlns:samlp="urn:oasis:names:tc:SAML:2.0:protocol"><Issuer xmlns="urn:oasis:names:tc:SAML:2.0:assertion">${issuer}</Issuer><samlp:NameIDPolicy Format="urn:oasis:names:tc:SAML:1.1:nameid-format:unspecified"/></samlp:AuthnRequest>`;

        // Trim and compress the XML
        const samlRequestXmlTrimmed = samlRequestXml
            .replace(/\s+/g, ' ') // Replace multiple spaces with a single space
            .replace(/>\s+</g, '><') // Remove spaces between XML tags
            .trim();
        // deflate before encode
        const deflatedSamlRequest = deflateRawSync(Buffer.from(samlRequestXmlTrimmed, 'utf-8'));
        const samlRequestBase64 = deflatedSamlRequest.toString('base64');
        const samlRequestEncoded = encodeURIComponent(samlRequestBase64);
        const redirectUrl = `https://login.microsoftonline.com/${entraTenantId}/saml2?SAMLRequest=${samlRequestEncoded}`;
        const res = await fetch(redirectUrl, {
            method: "GET",
        });
        if (!res.ok) {
            logger.error(`${req.nextUrl.pathname}\tERR_01_1_002_003認証処理システムエラーEntra ID APIアクセス失敗。SAMLリクエスト:${samlRequestXml}。SAMLリクエストURL:${redirectUrl}。レスポンスステータスコード:${res.status}。レスポンステキスト:${await res.text()}。id:${id}`);
            return new NextResponse(
                renderSSOErrorPage('ERR_01_1_002_003', '認証処理システムエラーEntra ID APIアクセス失敗', id),
                { status: 500, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
            );
        }
        logger.info(`${req.nextUrl.pathname}\t認証処理Web server(ECS)でSAMLリクエスト作成成功。id:${id}`);

        const { searchParams } = new URL(req.url)
        let shouldRedirect = true;
        shouldRedirect = searchParams.get('redirect') === 'false' ? false : true;
        if (shouldRedirect) {
            return NextResponse.redirect(redirectUrl)
        } else {
            return NextResponse.json({ Location: redirectUrl }, { status: 200 , headers: {'Content-Type': 'application/json'} });
        }
    } catch (err) {
        const id = `_${uuidv4()}`;
        logger.error(`${req.nextUrl.pathname}\tERR_01_1_001_001認証処理システムエラーWeb server(ECS)でSAMLリクエスト作成失敗:${err}。id:${id}`);
        return new NextResponse(
            renderSSOErrorPage('ERR_01_1_001_001', '認証処理システムエラーWeb server(ECS)でSAMLリクエスト作成失敗', id),
            { status: 500, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
        );
    }
}