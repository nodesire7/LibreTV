import crypto from 'node:crypto';
import { authMode, oauthConfig, guestConfig } from './oauth-config';

/**
 * 会话鉴权：httpOnly cookie + HMAC 签名。
 *
 * 相比旧版的改进：
 * - 页面源码不再下发 sha256(password)，前端拿不到任何可重放的凭证；
 * - 兼容模式「哈希即凭证」被彻底移除；
 * - 登录接口只接受 POST body，不再把明文密码放 query。
 */

export const SESSION_COOKIE = 'ltv_session';
const SESSION_TTL_MS = 90 * 24 * 60 * 60 * 1000; // 90 天

export function getPassword(): string {
  return process.env.PASSWORD || '';
}

export function isPasswordConfigured(): boolean {
  return authMode() === 'password' && getPassword().length > 0;
}

export function isAuthConfigured(): boolean {
  return authMode() === 'oauth' ? Boolean(oauthConfig()) : isPasswordConfigured();
}

function getSecret(): string {
  if (process.env.PROXY_SECRET) return process.env.PROXY_SECRET;
  return crypto.createHash('sha256').update(getPassword() + ':libretv::session-salt').digest('hex');
}

function hmac(payload: string): string {
  return crypto.createHmac('sha256', getSecret()).update(payload).digest('hex');
}

/** 生成签名会话 token：`<expiresAtMs>.<hmac>` */
export function signSession(): { token: string; expiresAt: number } {
  const expiresAt = Date.now() + SESSION_TTL_MS;
  const payload = String(expiresAt);
  return { token: `${payload}.${hmac(payload)}`, expiresAt };
}

/** 校验会话 token 的签名与有效期 */
export function verifySession(token: string | undefined | null): boolean {
  if (authMode() === 'oauth') return Boolean(readOAuthSession(token));
  if (!isPasswordConfigured() || !token) return false;
  const dot = token.lastIndexOf('.');
  if (dot <= 0) return false;
  const payload = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  const expected = hmac(payload);
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;
  const expiresAt = parseInt(payload, 10);
  if (!Number.isFinite(expiresAt)) return false;
  return Date.now() < expiresAt;
}

/** 恒定时间比较密码（比较 sha256 摘要避免长度泄漏） */
export function checkPassword(input: string): boolean {
  const password = getPassword();
  if (!isPasswordConfigured() || !password) return false;
  const a = crypto.createHash('sha256').update(input).digest();
  const b = crypto.createHash('sha256').update(password).digest();
  return crypto.timingSafeEqual(a, b);
}

/** 从请求 Cookie 中解析会话 */
export function sessionFromCookieHeader(cookieHeader: string | null): boolean {
  if (!cookieHeader) return false;
  const cookies = cookieHeader.split(';');
  for (const c of cookies) {
    const eq = c.indexOf('=');
    if (eq === -1) continue;
    const name = c.slice(0, eq).trim();
    if (name === SESSION_COOKIE) {
      try { return verifySession(decodeURIComponent(c.slice(eq + 1).trim())); } catch { return false; }
    }
  }
  return false;
}

// —— 登录速率限制（内存实现，单实例部署足够；多实例可换 Redis） ——

const attemptMap = new Map<string, { count: number; resetAt: number }>();
const MAX_ATTEMPTS = 10;
const WINDOW_MS = 10 * 60 * 1000;

export function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = attemptMap.get(ip);
  if (!entry || now > entry.resetAt) {
    attemptMap.set(ip, { count: 1, resetAt: now + WINDOW_MS });
    return true;
  }
  if (entry.count >= MAX_ATTEMPTS) return false;
  entry.count += 1;
  return true;
}

export function clearRateLimit(ip: string): void {
  attemptMap.delete(ip);
}

// 定期清理过期限流记录，避免长期运行下 Map 膨胀
if (typeof setInterval === 'function') {
  const timer = setInterval(() => {
    const now = Date.now();
    for (const [ip, entry] of attemptMap) {
      if (now > entry.resetAt) attemptMap.delete(ip);
    }
  }, 60 * 1000);
  // 不阻止 Node 进程退出
  if (typeof timer.unref === 'function') timer.unref();
}


// Distinct signed payloads prevent a legacy shared-password cookie from being accepted in OAuth mode.
export type OAuthIdentity = { kind: 'oauth' | 'guest'; id: string; name: string };
type OAuthSession = OAuthIdentity & { expiresAt: number; binding?: string };

function safeEqual(a: string, b: string): boolean {
  const aa = Buffer.from(a);
  const bb = Buffer.from(b);
  return aa.length === bb.length && crypto.timingSafeEqual(aa, bb);
}

function guestBinding(code: string, expiry: number): string {
  return hmac('guest-config:' + expiry + ':' + code);
}

export function checkGuestCode(input: string): boolean {
  const guest = guestConfig();
  return Boolean(guest && safeEqual(hmac(input), hmac(guest.code)));
}

export function signOAuthSession(identity: OAuthIdentity) {
  if (!oauthConfig()) throw new Error('OAuth is not configured');
  const guest = identity.kind === 'guest' ? guestConfig() : null;
  if (identity.kind === 'guest' && !guest) throw new Error('Guest expired');
  const expiresAt = Math.min(Date.now() + 24 * 60 * 60 * 1000, guest?.expiry ?? Infinity);
  const payload: OAuthSession = { ...identity, expiresAt,
    ...(guest ? { binding: guestBinding(guest.code, guest.expiry) } : {}) };
  const data = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const signed = 'v2.' + data;
  return { token: signed + '.' + hmac('oauth-session:' + signed), expiresAt };
}

export function readOAuthSession(token: string | null | undefined): OAuthIdentity | null {
  if (!oauthConfig() || !token || token.length > 4096) return null;
  const [version, data, signature, extra] = token.split('.');
  if (version !== 'v2' || !data || !signature || extra !== undefined) return null;
  if (!safeEqual(signature, hmac('oauth-session:v2.' + data))) return null;
  try {
    const session = JSON.parse(Buffer.from(data, 'base64url').toString('utf8')) as OAuthSession;
    if (typeof session.id !== 'string' || !session.id || typeof session.name !== 'string' ||
        !Number.isFinite(session.expiresAt) || session.expiresAt <= Date.now()) return null;
    if (session.kind === 'guest') {
      const guest = guestConfig();
      if (!guest || !session.binding || !safeEqual(session.binding, guestBinding(guest.code, guest.expiry))) return null;
    } else if (session.kind !== 'oauth') return null;
    return { kind: session.kind, id: session.id, name: session.name };
  } catch {
    return null;
  }
}

export function oauthIdentityFromCookieHeader(header: string | null): OAuthIdentity | null {
  for (const cookie of (header || '').split(';')) {
    const index = cookie.indexOf('=');
    if (index < 0 || cookie.slice(0, index).trim() !== SESSION_COOKIE) continue;
    try { return readOAuthSession(decodeURIComponent(cookie.slice(index + 1).trim())); }
    catch { return null; }
  }
  return null;
}
