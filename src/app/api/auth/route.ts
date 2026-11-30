import { NextResponse } from 'next/server';
import { SESSION_COOKIE, checkRateLimit, sessionFromCookieHeader, signSession, checkPassword, clearRateLimit } from '@/lib/auth';

import { authMode, guestConfig } from '@/lib/oauth-config';
import { checkGuestCode, signOAuthSession, isAuthConfigured, oauthIdentityFromCookieHeader } from '@/lib/auth';

export const runtime = 'nodejs';

export async function POST(req: Request) {
  if (!isAuthConfigured()) {
    return NextResponse.json(
      { success: false, error: '服务器未配置认证，请联系管理员' },
      { status: 503 }
    );
  }

  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || req.headers.get('x-real-ip') || 'unknown';
  if (!checkRateLimit(ip)) {
    return NextResponse.json(
      { success: false, error: '尝试次数过多，请 10 分钟后再试' },
      { status: 429 }
    );
  }

  const mode = authMode();
  if (mode === 'oauth' && !guestConfig()) {
    return NextResponse.json({ success: false, error: '请使用 GBTGame OAuth 登录' }, { status: 403 });
  }

  let password = '';
  try {
    const body = (await req.json()) as { password?: string };
    password = String(body.password ?? '');
  } catch {
    return NextResponse.json({ success: false, error: '请求格式错误' }, { status: 400 });
  }

  if (!(mode === 'oauth' ? checkGuestCode(password) : checkPassword(password))) {
    return NextResponse.json({ success: false, error: '密码错误' }, { status: 401 });
  }

  clearRateLimit(ip);
  const { token, expiresAt } = mode === 'oauth'
    ? signOAuthSession({ kind: 'guest', id: 'guest', name: '临时访客' }) : signSession();
  const res = NextResponse.json({ success: true }, { headers: { 'Cache-Control': 'private, no-store' } });
  // Cookie Secure 策略：COOKIE_SECURE 环境变量显式覆盖；否则按 x-forwarded-proto 推导。
  // 不能依赖 req.url——Next.js Route Handler 中它是内部转发地址，并非用户侧的原始协议。
  const secure = mode === 'oauth' || (process.env.COOKIE_SECURE === 'true'
    ? true
    : process.env.COOKIE_SECURE === 'false'
      ? false
      : (req.headers.get('x-forwarded-proto')?.split(',')[0]?.trim() ?? 'http') === 'https');
  res.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure,
    maxAge: Math.floor((expiresAt - Date.now()) / 1000),
    path: '/',
  });
  return res;
}

/** GET：查询当前会话状态 */
export async function GET(req: Request) {
  const verified = sessionFromCookieHeader(req.headers.get('cookie'));
  const user = authMode() === 'oauth' && verified ? oauthIdentityFromCookieHeader(req.headers.get('cookie')) : null;
  return NextResponse.json({ success: true, verified, user }, { headers: { 'Cache-Control': 'private, no-store' } });
}

/** DELETE：登出 */
export async function DELETE() {
  const res = NextResponse.json({ success: true }, { headers: { 'Cache-Control': 'private, no-store' } });
  res.cookies.set(SESSION_COOKIE, '', { httpOnly: true, maxAge: 0, path: '/' });
  return res;
}
