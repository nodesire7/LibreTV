# GBT 在线影院

GBTGame 旗下影视聚合搜索与在线观看平台，支持影视点播、IPTV 直播、换源测速、观看历史及 PWA。

- 正式站点：https://tv.gbtgame.me/
- GBTGame 论坛：https://bbs.gbtgame.me/
- 登录：使用 GBTGame OAuth 统一账号，无需单独注册，不提供临时访问码。
- 部署：[GBT 在线影院 OAuth 与 Docker 部署说明](docs/GBTGAME-OAUTH.md)

## 功能

- 多源聚合搜索、同名资源合并与换源测速
- HLS 播放、倍速、跳过片段、自动连播
- IPTV 直播、M3U 订阅、EPG 节目单
- 浏览器本地观看历史、播放进度与收藏
- 数据源订阅、配置导入导出（兼容上游旧格式）
- 深色 / 浅色主题与 PWA

## 开发与部署

基于 Next.js 15、TypeScript、ArtPlayer 与 hls.js。

```bash
npm ci
npm run typecheck
npm run lint
npm test
docker build -t libretv-gbtgame:2.24.0-oauth .
```

生产部署请参照 [OAuth 配置说明](docs/GBTGAME-OAUTH.md)，保留原有 Docker 数据源与反向代理配置。不要提交 OAuth 密钥。

## 开源与版权

本项目基于 [LibreSpark/LibreTV](https://github.com/LibreSpark/LibreTV) 二次开发，遵循 AGPL-3.0-or-later 许可证，保留原作者版权及许可证声明。上游通用功能文档见 [原项目文档](https://libretv.is-an.org/wiki/)。

本项目不存储或制作视频内容，仅提供第三方接口聚合及播放功能。请仅使用合法授权的数据源。
