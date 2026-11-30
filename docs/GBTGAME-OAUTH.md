# GBT 在线影院 · OAuth 与 Docker 部署

原版密码模式保持兼容。启用 OAuth 后，旧 PASSWORD 会话和密码登录均被拒绝；无需独立注册。首次部署先测试，不直接覆盖运行中容器。默认 OAuth 端点参考 PanIndex 的 GBT 插件协议，需在真实插件上核实。浏览器本地 IndexedDB / localStorage 保持原样；不是服务端多用户数据同步，同一浏览器不同账号仍共享原本的本地记录。

在 WordPress OAuth 插件创建独立 OAuth 客户端，登记完全一致的回调地址：
https://tv.gbtgame.me/api/auth/callback/gbtgame

环境变量（以现有 Docker Compose 为基础，仅新增这些变量并保留已有 DEFAULT_SOURCES 等配置）：

    AUTH_MODE=oauth
    OAUTH_CLIENT_ID=实际客户端ID
    OAUTH_CLIENT_SECRET=实际密钥
    OAUTH_AUTHORIZE_URL=https://bbs.gbtgame.me/wp-json/gbt-oauth/v1/authorize
    OAUTH_TOKEN_URL=https://bbs.gbtgame.me/wp-json/gbt-oauth/v1/token
    OAUTH_RESOURCE_URL=https://bbs.gbtgame.me/wp-json/gbt-oauth/v1/resource
    OAUTH_REDIRECT_URI=https://tv.gbtgame.me/api/auth/callback/gbtgame
    OAUTH_SCOPE=openid profile email
    OAUTH_PKCE=false
    PROXY_SECRET=至少32字符的独立高熵随机密钥
    COOKIE_SECURE=true

仅插件确认支持 S256 时，将 OAUTH_PKCE=true。OAuth 会话有效期24小时，本站退出删除会话 cookie，不退出论坛全站。论坛封号不会立即撤销已经签发的会话。真实密钥不得提交 GitHub。

OAuth 模式仅允许 GBTGame 账号登录，不提供临时访问码或本地注册入口。

Cloudflare 对 /api/* 必须绕过缓存，包括 /api/status 与 OAuth 回调。Nginx 建议仅 TV 站点关闭 OAuth 回调查询参数日志，正确传递可信真实 IP，禁止公众直连容器。发布前验证 OAuth 成功、取消授权、错误 state、旧密码拒绝、API 未认证拒绝、搜索、播放、IPTV。

构建：npm ci、npm run typecheck、npm run lint、npm test、docker build -t libretv-gbtgame:2.24.0-oauth .
