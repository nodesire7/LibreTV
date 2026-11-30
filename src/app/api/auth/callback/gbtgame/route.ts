import { NextRequest, NextResponse } from 'next/server';
import { FLOW_COOKIE, oauthConfig } from '@/lib/oauth-config';
import { checkFlow, exchangeIdentity, finishOAuth, setOAuthCookie } from '@/lib/oauth-client';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const config = oauthConfig();
  if (!config) return NextResponse.json({ error: 'GBTGame OAuth 未配置' },
    { status: 503, headers: { 'Cache-Control': 'no-store' } });
  const params = req.nextUrl.searchParams;
  const verifier = checkFlow(req.cookies.get(FLOW_COOKIE)?.value, params.get('state'), config.pkce);
  const code = params.get('code');
  if (verifier === null || !code || code.length > 2048 || params.has('error')) return finishOAuth(config, 'invalid_flow');
  try {
    const identity = await exchangeIdentity(config, code, verifier);
    return setOAuthCookie(finishOAuth(config), identity);
  } catch {
    // Do not include OAuth codes, tokens, secrets, or provider responses in logs or redirects.
    return finishOAuth(config, 'exchange_failed');
  }
}
