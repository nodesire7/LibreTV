import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { authMode, oauthConfig, guestConfig } from './oauth-config';
import { checkGuestCode, signOAuthSession, verifySession, signSession, readOAuthSession } from './auth';
import { startOAuth, checkFlow, parseIdentity, exchangeIdentity } from './oauth-client';

beforeEach(() => {
  vi.stubEnv('AUTH_MODE', 'oauth');
  vi.stubEnv('OAUTH_CLIENT_ID', 'test-client');
  vi.stubEnv('OAUTH_CLIENT_SECRET', 'test-secret');
  vi.stubEnv('PROXY_SECRET', 'x'.repeat(64));
  vi.stubEnv('PASSWORD', 'old-password');
  vi.stubEnv('OAUTH_PKCE', 'true');
  vi.stubEnv('GUEST_ACCESS_CODE', '');
  vi.stubEnv('GUEST_EXPIRES_AT', '');
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.useRealTimers(); });

describe('GBTGame OAuth integration', () => {
  it('fails closed when missing secrets or an unknown auth mode', () => {
    vi.stubEnv('OAUTH_CLIENT_SECRET', '');
    expect(oauthConfig()).toBeNull();
    expect(verifySession(signSession().token)).toBe(false);
    vi.stubEnv('AUTH_MODE', 'typo');
    expect(authMode()).toBe('oauth');
    expect(oauthConfig()).toBeNull();
  });
  it('rejects legacy, tampered and expired cookies', () => {
    vi.useFakeTimers();
    const token = signOAuthSession({ kind: 'oauth', id: '123', name: 'Test' }).token;
    expect(readOAuthSession(token)?.id).toBe('123');
    expect(verifySession(signSession().token)).toBe(false);
    expect(verifySession(token + 'x')).toBe(false);
    vi.setSystemTime(Date.now() + 25 * 3600_000);
    expect(verifySession(token)).toBe(false);
  });
  it('guest is opt-in and expires or is revoked by changing code', () => {
    expect(guestConfig()).toBeNull();
    vi.stubEnv('GUEST_ACCESS_CODE', 'test-guest-code-long');
    vi.stubEnv('GUEST_EXPIRES_AT', new Date(Date.now() + 60_000).toISOString());
    expect(checkGuestCode('wrong')).toBe(false);
    expect(checkGuestCode('test-guest-code-long')).toBe(true);
    const session = signOAuthSession({ kind: 'guest', id: 'guest', name: 'Guest' });
    expect(session.expiresAt).toBeLessThanOrEqual(Date.now() + 60_000);
    expect(verifySession(session.token)).toBe(true);
    vi.stubEnv('GUEST_ACCESS_CODE', 'another-guest-code-long');
    expect(verifySession(session.token)).toBe(false);
    vi.stubEnv('GUEST_EXPIRES_AT', '2000-01-01T00:00:00Z');
    expect(guestConfig()).toBeNull();
  });
  it('uses browser-bound state and S256 when enabled', () => {
    const res = startOAuth(oauthConfig()!);
    const url = new URL(res.headers.get('location')!);
    const raw = res.cookies.get('__Host-ltv_oauth_flow')?.value;
    const state = url.searchParams.get('state');
    expect(url.searchParams.get('code_challenge_method')).toBe('S256');
    expect(checkFlow(raw, state, true)).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(checkFlow(raw, 'x'.repeat(43), true)).toBeNull();
    expect(checkFlow(undefined, state, true)).toBeNull();
  });
  it('only accepts a real user identity from the resource endpoint', () => {
    expect(parseIdentity({ ID: 42, display_name: 'User' })).toEqual({ kind: 'oauth', id: '42', name: 'User' });
    expect(parseIdentity({ email: 'fake@example.com' })).toBeNull();
    expect(parseIdentity({ id: 0 })).toBeNull();
  });
  it('exchanges the code on the server and uses the returned bearer token', async () => {
    const mock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ access_token: 'test-token' })))
      .mockResolvedValueOnce(new Response(JSON.stringify({ ID: 42, display_name: 'User' })));
    vi.stubGlobal('fetch', mock);
    const user = await exchangeIdentity(oauthConfig()!, 'auth-code', 'verifier');
    expect(user.id).toBe('42');
    expect(mock.mock.calls[0][1].body.get('client_secret')).toBe('test-secret');
    expect(mock.mock.calls[0][1].body.get('code_verifier')).toBe('verifier');
    expect(mock.mock.calls[1][1].headers.Authorization).toBe('Bearer test-token');
  });
});
