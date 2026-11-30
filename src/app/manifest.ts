import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'GBT 在线影院 - 免费在线视频搜索与观看平台',
    short_name: 'GBT 影院',
    description: 'GBTGame 影视聚合搜索、在线观看与 IPTV 直播',
    start_url: '/',
    display: 'standalone',
    background_color: '#111111',
    theme_color: '#0b101a',
    icons: [{ src: '/icons/gbt-cinema.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }],
  };
}
