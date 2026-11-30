import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { FLOW_COOKIE, FLOW_TTL_SECONDS, oauthConfig } from './oauth-config';
import { SESSION_COOKIE, signOAuthSession, type OAuthIdentity } from './auth';

type Config = NonNullable<ReturnType<typeof oauthConfig>>;
const cookieOptions = { httpOnly: true, secure: true, sameSite: 'lax' as const, path: '/' };
const privateHeaders = { 'Cache-Control': 'private, no-store', 'Referrer-Policy': 'no-referrer' };

export function setOAuthCookie(res: NextResponse, identity: OAuthIdentity) {
  const session = signOAuthSession(identity);
  res.cookies.set(SESSION_COOKIE, session.token, {
    ...cookieOptions, maxAge: Math.max(0, Math.floor((session.expiresAt - Date.now()) / 1000)),
  });
  return res;
}

export function startOAuth(config: Config) {
  const state = crypto.randomBytes(32).toString('base64url');
  const verifier = config.pkce ? crypto.randomBytes(32).toString('base64url') : '';
  const flow = JSON.stringify({ state, verifier, expires: Date.now() + FLOW_TTL_SECONDS * 1000 });
  const target = new URL(config.authorize);
  const params = new URLSearchParams({ client_id: config.clientId, redirect_uri: config.redirectUri,
    response_type: 'code', state });
  if (config.scope) params.set('scope', config.scope);
  if (verifier) {
    params.set('code_challenge_method', 'S256');
    params.set('code_challenge', crypto.createHash('sha256').update(verifier).digest('base64url'));
  }
  params.forEach((value, key) => target.searchParams.set(key, value));
  const res = NextResponse.redirect(target, { status: 303, headers: privateHeaders });
  res.cookies.set(FLOW_COOKIE, Buffer.from(flow).toString('base64url'), {
    ...cookieOptions, maxAge: FLOW_TTL_SECONDS,
  });
  return res;
}

export function checkFlow(raw: string | undefined, state: string | null, pkce: boolean): string | null {
  if (!raw || raw.length > 1024 || !state || !/^[A-Za-z0-9_-]{43}$/.test(state)) return null;
  try {
    const flow = JSON.parse(Buffer.from(raw, 'base64url').toString('utf8'));
    if (typeof flow.state !== 'string' || flow.state !== state || !Number.isFinite(flow.expires) ||
        flow.expires <= Date.now() || flow.expires > Date.now() + FLOW_TTL_SECONDS * 1000) return null;
    if (pkce && (typeof flow.verifier !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(flow.verifier))) return null;
    return pkce ? flow.verifier : '';
  } catch { return null; }
}

export function finishOAuth(config: Config, error?: string) {
  const target = new URL('/', config.origin);
  if (error) target.searchParams.set('oauth_error', error);
  const res = NextResponse.redirect(target, { status: 303, headers: privateHeaders });
  res.cookies.set(FLOW_COOKIE, '', { ...cookieOptions, maxAge: 0 });
  return res;
}

export function parseIdentity(data: unknown): OAuthIdentity | null {
  if (!data || typeof data !== 'object') return null;
  const user = data as Record<string, unknown>;
  const rawId = user.ID ?? user.id ?? user.sub ?? user.user_id;
  if (typeof rawId !== 'string' && typeof rawId !== 'number') return null;
  if (typeof rawId === 'number' && (!Number.isSafeInteger(rawId) || rawId <= 0)) return null;
  const id = String(rawId).trim();
  if (!id || id === '0' || id.length > 128) return null;
  const rawName = user.display_name ?? user.nickname ?? user.name ?? user.user_login;
  const name = typeof rawName === 'string' ? rawName.trim().slice(0, 100) : '';
  return { kind: 'oauth', id, name: name || 'GBTGame 用户' };
}

export async function exchangeIdentity(config: Config, code: string, verifier: string) {
  const body = new URLSearchParams({ grant_type: 'authorization_code', client_id: config.clientId,
    client_secret: config.clientSecret, redirect_uri: config.redirectUri, code });
  if (config.pkce) body.set('code_verifier', verifier);
  const tokenRes = await fetch(config.token, { method: 'POST', body,
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
    redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(15000) });
  if (!tokenRes.ok) throw new Error('OAuth token exchange failed');
  const tokenData = await tokenRes.json();
  if (typeof tokenData.access_token !== 'string' || !tokenData.access_token || tokenData.access_token.length > 8192 ||
      /[\r\n]/.test(tokenData.access_token)) throw new Error('Invalid OAuth token');
  const userRes = await fetch(config.resource, {
    headers: { Authorization: 'Bearer ' + tokenData.access_token, Accept: 'application/json' },
    redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(15000) });
  if (!userRes.ok) throw new Error('OAuth resource request failed');
  const identity = parseIdentity(await userRes.json());
  if (!identity) throw new Error('Invalid OAuth identity');
  return identity;
}
