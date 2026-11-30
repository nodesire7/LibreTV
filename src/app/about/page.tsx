'use client';

import { Header } from '@/components/header';
import { SiteFooter } from '@/components/site-footer';

export default function AboutPage() {
  return (
    <div className="min-h-screen flex flex-col">
      <Header />
      <main className="flex-1 max-w-2xl w-full mx-auto px-4 py-10 space-y-8">
        <section>
          <h1 className="text-xl font-bold text-content mb-3">关于 GBT 在线影院</h1>
          <p className="text-sm text-muted leading-relaxed">
            GBT 在线影院 是一个免费的在线视频搜索与观看平台。输入片名即可在多个点播源中聚合搜索，
            使用 GBTGame 论坛账号登录，无需单独注册；不存储任何视频文件。所有播放内容均来自第三方公开接口。
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-content mb-2.5">快捷键</h2>
          <ul className="text-sm text-muted space-y-1.5 list-disc list-inside">
            <li><code className="text-accent">空格</code> 播放 / 暂停</li>
            <li><code className="text-accent">←</code> / <code className="text-accent">→</code> 快退 / 快进 5 秒</li>
            <li><code className="text-accent">↑</code> / <code className="text-accent">↓</code> 音量调节</li>
            <li><code className="text-accent">F</code> 切换全屏</li>
            <li><code className="text-accent">Alt + ←/→</code> 上一集 / 下一集</li>
            <li>移动端长按视频可 3 倍速播放</li>
          </ul>
        </section>

        <section>
          <h2 className="text-base font-semibold text-content mb-2.5">隐私与数据</h2>
          <p className="text-sm text-muted leading-relaxed">
            搜索历史、观看进度等保存在本设备浏览器中（IndexedDB）。登录通过 GBTGame OAuth 完成，本站使用签名会话 Cookie。搜索由服务端代理，部分播放资源可能由浏览器直接请求第三方。
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-content mb-2.5">开源说明</h2>
          <p className="text-sm text-muted leading-relaxed">GBT 在线影院基于 <a className="text-accent" href="https://github.com/LibreSpark/LibreTV" target="_blank" rel="noopener noreferrer">LibreTV</a> 二次开发，遵循 AGPL-3.0 许可证。<a className="text-accent" href="https://github.com/nodesire7/LibreTV/tree/gbtgame-oauth" target="_blank" rel="noopener noreferrer">查看本项目源码</a>。</p>
        </section>
        <section>
          <h2 className="text-base font-semibold text-content mb-2.5">免责声明</h2>
          <p className="text-sm text-faint leading-relaxed">
            本项目不存储、不制作任何视频内容，仅提供第三方公开接口的聚合与播放能力。
            请尊重版权，所有内容的合法性由对应数据源负责。
          </p>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
