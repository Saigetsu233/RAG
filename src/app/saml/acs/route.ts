import { NextRequest, NextResponse } from 'next/server';
import { XMLParser } from 'fast-xml-parser';
import { SignedXml } from 'xml-crypto';

import { ExclusiveCanonicalization } from 'xml-crypto/lib/exclusive-canonicalization';
import { renderSSOErrorPage } from '../../lib/ssoErrorHandler';
import { logger } from '../../lib/logger';
import { v4 as uuidv4 } from "uuid";
import { redis } from "@/app/lib/redisClient"


(SignedXml as any).CanonicalizationAlgorithms = (SignedXml as any).CanonicalizationAlgorithms || {};


(SignedXml as any).CanonicalizationAlgorithms[

    "http://www.w3.org/2001/10/xml-exc-c14n#"

] = ExclusiveCanonicalization;


export async function POST(req: NextRequest) {
    const praiseWebUrl = `${process.env.PRAISE_WEB_URL!}`;
    const entraTenantId = `${process.env.ENTRA_TENANT_ID!}`;
    const samlCertificate = process.env.SAML_CERTIFICATE?.replace(/\r|\n|\s+/g, '');
    const privateKey = `-----BEGIN PRIVATE KEY-----\n${samlCertificate}\n-----END PRIVATE KEY-----`;
    const clockSkew = 300;

    let samlResponseBase64: string | undefined;

    // Extract saml response
    try {
        const formData = await req.formData();
        samlResponseBase64 = formData.get('SAMLResponse')?.toString();
        if (!samlResponseBase64) {
            throw new Error();
        }
    } catch (err: any) {
        logger.error(`${req.nextUrl.pathname}\tERR_01_1_001_002認証処理システムエラーWeb server(ECS)でバリデーション失敗。SAMLレスポンスがないです。`);
        return new NextResponse(
            renderSSOErrorPage('ERR_01_1_001_001', '認証処理システムエラーWeb server(ECS)でバリデーション失敗', ''),
            { status: 400, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
        );
    }

    // Parse saml response
    const samlResponseXml = Buffer.from(samlResponseBase64, 'base64').toString('utf-8');
    const parser = new XMLParser({
        ignoreAttributes: false,
        attributeNamePrefix: '@_',
    });
    const parsedXml = parser.parse(samlResponseXml);

    // Extract the request requestId
    const requestId = parsedXml?.['samlp:Response']?.['@_ID'];
    if (!requestId) {
        logger.error(`${req.nextUrl.pathname}\tERR_01_1_001_002認証処理システムエラーWeb server(ECS)でバリデーション失敗。リクエストidがないです。`);
        return new NextResponse(
            renderSSOErrorPage('ERR_01_1_001_001', '認証処理システムエラーWeb server(ECS)でバリデーション失敗', ''),
            { status: 401, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
        );
    }

    // Extract the issuer
    const issuer = parsedXml?.['samlp:Response']?.['Issuer']?.['#text'];
    if (!issuer) {
        logger.error(`${req.nextUrl.pathname}\tERR_01_1_001_002認証処理システムエラーWeb server(ECS)でバリデーション失敗。issuerがないです。`);
        return new NextResponse(
            renderSSOErrorPage('ERR_01_1_001_001', '認証処理システムエラーWeb server(ECS)でバリデーション失敗', ''),
            { status: 401, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
        );
    }

    // Check the issuer
    const expectedIssuer = `https://sts.windows.net/${entraTenantId}/`;
    if (issuer !== expectedIssuer) {
        logger.error(`${req.nextUrl.pathname}\tERR_01_1_001_002認証処理システムエラーWeb server(ECS)でバリデーション失敗。issuerが無効です。リクエストid:${requestId}`);
        return new NextResponse(
            renderSSOErrorPage('ERR_01_1_001_001', '認証処理システムエラーWeb server(ECS)でバリデーション失敗', requestId),
            { status: 401, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
        );
    }

    // Extract the EncryptedAssertion
    const encryptedAssertion = parsedXml?.['samlp:Response']?.['EncryptedAssertion'];
    if (!encryptedAssertion) {
        logger.error(`${req.nextUrl.pathname}\tERR_01_1_001_002認証処理システムエラーWeb server(ECS)でバリデーション失敗。EncryptedAssertionがないです。リクエストid:${requestId}`);
        return new NextResponse(
            renderSSOErrorPage('ERR_01_1_001_001', '認証処理システムエラーWeb server(ECS)でバリデーション失敗', requestId),
            { status: 401, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
        );
    }

    // Extract the EncryptedData
    const match = /<xenc:EncryptedData[\s\S]*?<\/xenc:EncryptedData>/g.exec(samlResponseXml)
    const encryptedData: string = match ? match[0] : '';
    if (!encryptedData) {
        logger.error(`${req.nextUrl.pathname}\tERR_01_1_001_002認証処理システムエラーWeb server(ECS)でバリデーション失敗。EncryptedDataないです。リクエストid:${requestId}`);
        return new NextResponse(
            renderSSOErrorPage('ERR_01_1_001_001', '認証処理システムエラーWeb server(ECS)でバリデーション失敗', requestId),
            { status: 401, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
        );
    }

    // Decrypt the EncryptedData
    const options = {
        key: privateKey,
        disallowDecryptionWithInsecureAlgorithm: false,
        warnInsecureAlgorithm: true
    };
    const decryptedAssertion = decrypt(encryptedData, options, function (err, result) {
        if (err) {
            logger.error(`${req.nextUrl.pathname}\tERR_01_1_001_002認証処理システムエラーWeb server(ECS)でバリデーション失敗。暗号データ複合にエラーが起きた:${err}。リクエストid:${requestId}`);
            return undefined
        }
        return result
    })
    if (decryptedAssertion === undefined) {
        return new NextResponse(
            renderSSOErrorPage('ERR_01_1_001_002', '認証処理システムエラーWeb server(ECS)でバリデーション失敗', requestId),
            { status: 500, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
        );
    }

    // Parse assertion
    const parsedAssertionXml = parser.parse(decryptedAssertion);

    // Extract signature
    const signatureMatch = (decryptedAssertion as string).match(/<(\w+:)?Signature[\s\S]*?<\/(\w+:)?Signature>/);
    const signature = signatureMatch?.[0];
    if (!signature) {
        logger.error(`${req.nextUrl.pathname}\tERR_01_1_001_002認証処理システムエラーWeb server(ECS)でバリデーション失敗。signatureがないです。リクエストid:${requestId}`);
        return new NextResponse(
            renderSSOErrorPage('ERR_01_1_001_001', '認証処理システムエラーWeb server(ECS)でバリデーション失敗', requestId),
            { status: 401, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
        );
    }

    // Check the signature
    const publicCertBase64 = parsedAssertionXml?.['Assertion']?.['Signature']?.['KeyInfo']?.['X509Data']?.['X509Certificate'];
    const certPem = `-----BEGIN CERTIFICATE-----\n${publicCertBase64}\n-----END CERTIFICATE-----`;
    const sig = new SignedXml({ publicCert: certPem }) as any;
    sig.loadSignature(signature);
    const isValid = sig.checkSignature(decryptedAssertion);
    if (!isValid) {
        logger.error(`${req.nextUrl.pathname}\tERR_01_1_001_002認証処理システムエラーWeb server(ECS)でバリデーション失敗。signatureが有効ではない。リクエストid:${requestId}`);
        return new NextResponse(
            renderSSOErrorPage('ERR_01_1_001_001', '認証処理システムエラーWeb server(ECS)でバリデーション失敗', requestId),
            { status: 401, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
        );
    }

    // Check the audience
    const expectedAudience = new URL('/saml/metadata/', praiseWebUrl).toString();
    const audience = parsedAssertionXml?.['Assertion']?.['Conditions']?.['AudienceRestriction']?.['Audience'] || null;
    if (audience !== expectedAudience) {
        logger.error(`${req.nextUrl.pathname}\tERR_01_1_001_002認証処理システムエラーWeb server(ECS)でバリデーション失敗。audienceが有効ではない。リクエストid:${requestId}`);
        return new NextResponse(
            renderSSOErrorPage('ERR_01_1_001_001', '認証処理システムエラーWeb server(ECS)でバリデーション失敗', requestId),
            { status: 401, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
        );
    }

    // Check the NotBefore
    const now = new Date();
    const notBefore = parsedAssertionXml?.['Assertion']?.['Conditions']?.['@_NotBefore'] || null;
    if (notBefore && now < new Date(new Date(notBefore).getTime() - clockSkew * 1000)) {
        logger.error(`${req.nextUrl.pathname}\tERR_01_1_001_002認証処理システムエラーWeb server(ECS)でバリデーション失敗。notBeforeが有効ではない。リクエストid:${requestId}`);
        return new NextResponse(
            renderSSOErrorPage('ERR_01_1_001_001', '認証処理システムエラーWeb server(ECS)でバリデーション失敗', requestId),
            { status: 401, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
        );
    }

    // Check the NotOnOrAfter
    const notOnOrAfter = parsedAssertionXml?.['Assertion']?.['Conditions']?.['@_NotOnOrAfter'] || null;
    if (notOnOrAfter && now >= new Date(new Date(notOnOrAfter).getTime() + clockSkew * 1000)) {
        logger.error(`${req.nextUrl.pathname}\tERR_01_1_001_002認証処理システムエラーWeb server(ECS)でバリデーション失敗。notOnOrAfterが有効ではない。リクエストid:${requestId}`);
        return new NextResponse(
            renderSSOErrorPage('ERR_01_1_001_001', '認証処理システムエラーWeb server(ECS)でバリデーション失敗', requestId),
            { status: 401, headers: {'Content-Type': 'text/html; charset=utf-8'} }
        );
    }

    // Extract the nameId
    const nameId = parsedAssertionXml?.['Assertion']?.['Subject']?.['NameID']?.['#text'] || null;
    if (!nameId) {
        logger.error(`${req.nextUrl.pathname}\tERR_01_1_001_002認証処理システムエラーWeb server(ECS)でバリデーション失敗。useridがない。リクエストid:${requestId}`);
        return new NextResponse(
            renderSSOErrorPage('ERR_01_1_001_001', '認証処理システムエラーWeb server(ECS)でバリデーション失敗', requestId),
            { status: 401, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
        );
    }

    // Extract the adGroup
    const adGroups: string[] = [];
    const attributes = parsedAssertionXml?.['Assertion']?.['AttributeStatement']?.['Attribute'] || [];
    for (const obj of attributes) {
        if (obj?.['@_Name'] === 'http://schemas.microsoft.com/ws/2008/06/identity/claims/groups') {
            adGroups.push(`${obj?.['AttributeValue']}`);
        }
    }
    const adGroup = adGroups.join(',');
    if (!adGroup) {
        logger.error(`${req.nextUrl.pathname}\tERR_01_1_001_002認証処理システムエラーWeb server(ECS)でバリデーション失敗。groupsがない。リクエストid:${requestId}`);
        return new NextResponse(
            renderSSOErrorPage('ERR_01_1_001_001', '認証処理システムエラーWeb server(ECS)でバリデーション失敗', requestId),
            { status: 401, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
        );
    }

    // redirect to chat
    const sessionId = uuidv4();
    const sessionExpires = new Date(Date.now() + 30 * 60 * 1000);

    try {
        await redis.hset(`session:${sessionId}`, {
            user_id: nameId,
            last_access_time: Date.now().toString(),
        })
        await redis.expire(`session:${sessionId}`, 1800);
    } catch (err) {
        console.error("redis書き込み失敗", err);
    }

    const res = NextResponse.redirect(`${praiseWebUrl}`, 302);
    res.cookies.set({
        name: 'userId',
        value: `${nameId}`,
        sameSite: 'lax'
    })
    res.cookies.set({
        name: 'adGroup',
        value: `${adGroup}`,
        sameSite: 'lax'
    })
    res.cookies.set({
        name: 'sessionId',
        value: `${sessionId}`,
        sameSite: 'lax',
        expires: sessionExpires
    })
    logger.info(`${req.nextUrl.pathname}\t認証処理Web server(ECS)でバリデーション成功。リクエストid:${requestId}`);
    return res;
}