import type { Metadata, Viewport } from 'next';
import './globals.css';
import { Providers } from '@/components/providers';

export const metadata: Metadata = {
  title: {
    default: 'GBT 在线影院 - 影视搜索与在线观看',
    template: '%s - GBT 在线影院',
  },
  description:
    'GBT 在线影院提供影视聚合搜索、在线观看和 IPTV 直播服务，使用 GBTGame 论坛账号登录。',
  applicationName: 'GBT 在线影院',
  openGraph: { siteName: 'GBT 在线影院', title: 'GBT 在线影院', description: '影视聚合搜索、在线观看与 IPTV 直播。', url: 'https://tv.gbtgame.me/' },
  manifest: '/manifest.webmanifest',
  icons: {
    icon: [{ url: '/icons/gbt-cinema.svg', type: 'image/svg+xml', sizes: 'any' }],
    apple: [{ url: '/icons/gbt-cinema.svg' }],
  },
};

export const viewport: Viewport = {
  themeColor: '#0b101a',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN" suppressHydrationWarning>
      <head>
        {/* 首屏前同步主题，避免亮暗闪烁 */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              "(function(){try{var t=localStorage.getItem('libretv-theme')||'dark';var d=t==='dark'||(t==='system'&&window.matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.classList.toggle('dark',d);}catch(e){}})()",
          }}
        />
      </head>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
