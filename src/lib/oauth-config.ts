// GBTGame OAuth 2.0 client: server-only runtime configuration.
export const CALLBACK_PATH = '/api/auth/callback/gbtgame';
export const FLOW_COOKIE = '__Host-ltv_oauth_flow';
export const FLOW_TTL_SECONDS = 600;
const defaultBase = 'https://bbs.gbtgame.me/wp-json/gbt-oauth/v1';

export function authMode(): 'oauth' | 'password' {
  // Invalid explicit values fail closed rather than silently restoring password auth.
  return process.env.AUTH_MODE && process.env.AUTH_MODE !== 'password' ? 'oauth' : 'password';
}

function httpsUrl(value: string): URL {
  const url = new URL(value);
  if (url.protocol !== 'https:' || url.username || url.password || url.hash) throw new Error('Invalid OAuth HTTPS URL');
  return url;
}

export function oauthConfig() {
  if (authMode() !== 'oauth' || process.env.AUTH_MODE !== 'oauth') return null;
  const clientId = process.env.OAUTH_CLIENT_ID?.trim();
  const clientSecret = process.env.OAUTH_CLIENT_SECRET;
  if (!clientId || !clientSecret || (process.env.PROXY_SECRET?.length ?? 0) < 32) return null;
  try {
    const redirectUri = httpsUrl(process.env.OAUTH_REDIRECT_URI || 'https://tv.gbtgame.me' + CALLBACK_PATH);
    if (redirectUri.pathname !== CALLBACK_PATH || redirectUri.search) return null;
    const authorize = httpsUrl(process.env.OAUTH_AUTHORIZE_URL || defaultBase + '/authorize');
    const token = httpsUrl(process.env.OAUTH_TOKEN_URL || defaultBase + '/token');
    const resource = httpsUrl(process.env.OAUTH_RESOURCE_URL || defaultBase + '/resource');
    if (authorize.origin !== token.origin || token.origin !== resource.origin) return null;
    return { clientId, clientSecret, redirectUri: redirectUri.href, origin: redirectUri.origin,
      authorize, token, resource, scope: process.env.OAUTH_SCOPE ?? 'openid profile email',
      pkce: process.env.OAUTH_PKCE === 'true' };
  } catch {
    return null;
  }
}

export function guestConfig() {
  if (!oauthConfig()) return null;
  const code = process.env.GUEST_ACCESS_CODE;
  const rawExpiry = process.env.GUEST_EXPIRES_AT;
  if (!code || code.length < 16 || !rawExpiry || !/Z$/.test(rawExpiry)) return null;
  const expiry = Date.parse(rawExpiry);
  if (!Number.isFinite(expiry) || expiry <= Date.now()) return null;
  return { code, expiry };
}
