import { NextResponse } from 'next/server';
import { oauthConfig } from '@/lib/oauth-config';
import { startOAuth } from '@/lib/oauth-client';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export function GET() {
  const config = oauthConfig();
  if (!config) return NextResponse.json({ error: 'GBTGame OAuth 未配置' },
    { status: 503, headers: { 'Cache-Control': 'no-store' } });
  return startOAuth(config);
}
