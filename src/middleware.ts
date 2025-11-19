// src/middleware.ts

import { NextRequest, NextResponse } from 'next/server';

const PROTECTED_PATHS = ['/']

export async function middleware(req: NextRequest) {
    const isProtected = PROTECTED_PATHS.some(path =>
        req.nextUrl.pathname.startsWith(path)
    );
    const userId = req.cookies.get('userId')?.value;
    const adGroup = req.cookies.get('adGroup')?.value;

    if ((isProtected && !userId) || (isProtected && !adGroup)) {
        const url = new URL('/saml/login', req.nextUrl.origin);
        return NextResponse.redirect(url);
    }

    return NextResponse.next()
}

export const config = {
    matcher: ['/']
}