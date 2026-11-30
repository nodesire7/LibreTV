'use client';

import { useAuth } from '@/components/auth';

export function SiteFooter() {
  const { version } = useAuth();
  return (
    <footer className="border-t border-line py-4">
      <p className="text-center text-xs text-faint">
        <a href="https://tv.gbtgame.me/" className="hover:text-accent">GBT 在线影院{version ? ` v${version}` : ''}</a>
        {' · '}
        <a href="https://bbs.gbtgame.me/" target="_blank" rel="noopener noreferrer" className="hover:text-accent">GBTGame 论坛</a>
        {' · '}
        <a href="https://github.com/nodesire7/LibreTV/tree/gbtgame-oauth" target="_blank" rel="noopener noreferrer" className="hover:text-accent">开源代码（AGPL-3.0）</a>
      </p>
    </footer>
  );
}
