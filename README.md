# Image-wmxhub

Image-wmxhub 是一个面向内部运营和多用户分发的图片生成管理系统。项目提供 Web 管理台、用户额度、账号池、图片任务、图片管理、操作日志和 OpenAI 风格图片接口，适合部署为私有图片生成服务。

> 本项目需要自行准备可用的上游账号或令牌。使用前请确认符合上游服务条款、当地法律法规和平台内容安全要求。

## 功能

- 多用户登录：支持管理员和普通用户角色。
- 用户额度：普通用户按图片张数扣减额度，失败时自动返还。
- 账号池管理：管理员可维护上游账号、状态、额度和账号分配关系。
- 图片任务队列：前端提交任务，后端异步轮询图片结果。
- 图片管理：支持按时间查看、预览、下载、删除、压缩和标签管理。
- 操作日志：记录调用、账号、图片等运营事件。
- API Key：普通用户可创建自己的 API Key 调用兼容接口。
- 存储后端：支持本地、WebDAV、Cloudflare R2，以及 SQLite/PostgreSQL 数据存储。
- OpenAI 兼容接口：提供 `/v1/images/generations`、`/v1/images/edits`、`/v1/models`。
- 反向代理友好：支持 HTTPS 反向代理下生成正确的图片 URL。

## 技术栈

- 后端：FastAPI、Uvicorn、SQLAlchemy、Python 3.13
- 前端：Next.js 16、React 19、Tailwind CSS
- 数据库：SQLite 或 PostgreSQL
- 可选缓存：Redis
- 图片存储：本地文件、WebDAV、Cloudflare R2
- 部署：Docker、Docker Compose

## 项目结构

```text
.
├── api/                         # FastAPI 路由
├── services/                    # 业务逻辑、存储、协议适配
├── web/                         # Next.js 前端
├── scripts/                     # 维护脚本
├── data/                        # 运行时数据，默认不入库
├── config.example.json          # 可公开的配置示例
├── docker-compose.local.yml     # 本地 Docker 示例
├── docker-compose.prod.example.yml
└── Dockerfile
```

## 快速开始

### 1. 准备环境变量

```bash
cp .env.example .env
```

编辑 `.env`，至少替换这些值：

```env
MIAOWAZZIMAGE_AUTH_KEY=replace-with-a-long-random-secret
APP_JWT_SECRET=replace-with-another-long-random-secret
APP_ADMIN_USERNAME=admin
APP_ADMIN_PASSWORD=replace-with-a-strong-password
```

推荐用下面的命令生成随机密钥：

```bash
openssl rand -hex 32
```

### 2. 本地 Docker 启动

```bash
docker compose -f docker-compose.local.yml up -d --build
```

访问：

```text
http://127.0.0.1:8000
```

### 3. 生产部署

生产环境建议从示例文件复制一份本地 compose 文件：

```bash
cp docker-compose.prod.example.yml docker-compose.prod.yml
docker compose -f docker-compose.prod.yml up -d --build
```

`docker-compose.prod.yml` 已加入 `.gitignore`，可以在服务器上按需修改端口、挂载目录和容器名称，不会被误提交。

## 生产部署说明

### 推荐配置

- 生产环境建议使用 `STORAGE_BACKEND=postgres`。
- 建议在 Nginx 或其他反向代理后面运行，只监听 `127.0.0.1:8000`。
- R2 bucket 建议保持私有，由后端控制图片访问。
- `MIAOWAZZIMAGE_AUTH_KEY`、`APP_JWT_SECRET`、`APP_ADMIN_PASSWORD` 必须替换成强随机值。

### 服务器部署步骤

```bash
sudo mkdir -p /opt/image-wmxhub
sudo chown -R "$USER":"$USER" /opt/image-wmxhub
git clone https://github.com/<your-name>/<your-repo>.git /opt/image-wmxhub
cd /opt/image-wmxhub
cp .env.example .env
cp docker-compose.prod.example.yml docker-compose.prod.yml
docker compose -f docker-compose.prod.yml up -d --build
```

生产环境 `.env` 参考：

```env
STORAGE_BACKEND=postgres
DATABASE_URL=postgresql://postgres:your_postgres_password@your_postgres_host:5432/image_wmxhub

REDIS_URL=

MIAOWAZZIMAGE_AUTH_KEY=change_me_to_a_long_random_secret
APP_JWT_SECRET=change_me_to_another_long_random_secret
APP_ADMIN_USERNAME=admin
APP_ADMIN_PASSWORD=change_me_before_deploy
APP_ACCESS_TOKEN_TTL_SECONDS=604800

MIAOWAZZIMAGE_BASE_URL=https://your-domain.com

R2_ENDPOINT_URL=
R2_ACCESS_KEY_ID=
R2_SECRET_ACCESS_KEY=
R2_REGION=auto
R2_BUCKET=
R2_PUBLIC_BASE_URL=
```

### Nginx 反向代理示例

```nginx
server {
    listen 80;
    server_name your-domain.com;

    location ^~ /.well-known/acme-challenge/ {
        default_type "text/plain";
        root /usr/share/nginx/html;
    }

    location / {
        return 301 https://$host$request_uri;
    }
}

server {
    listen 443 ssl;
    server_name your-domain.com;

    ssl_certificate /etc/letsencrypt/live/your-domain.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/your-domain.com/privkey.pem;

    client_max_body_size 100M;
    client_body_timeout 300s;

    location / {
        proxy_pass http://127.0.0.1:8000;
        proxy_http_version 1.1;

        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;

        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";

        proxy_connect_timeout 60s;
        proxy_send_timeout 3600s;
        proxy_read_timeout 3600s;
        send_timeout 3600s;

        proxy_buffering off;
        proxy_request_buffering off;
        proxy_max_temp_file_size 0;
    }
}
```

### 常用运维命令

```bash
docker compose -f docker-compose.prod.yml ps
docker compose -f docker-compose.prod.yml logs -f --tail 100
docker compose -f docker-compose.prod.yml restart
docker compose -f docker-compose.prod.yml down
COMPOSE_FILE=docker-compose.prod.yml bash scripts/update-deploy.sh
```

## 配置说明

| 变量 | 说明 |
| --- | --- |
| `STORAGE_BACKEND` | 账号和配置存储后端，可选 `json`、`sqlite`、`postgres`、`git`。 |
| `DATABASE_URL` | SQLAlchemy 数据库连接串，SQLite/PostgreSQL 模式使用。 |
| `REDIS_URL` | 可选 Redis 地址，例如 `redis://:password@host:6379/0`。 |
| `MIAOWAZZIMAGE_AUTH_KEY` | 兼容旧鉴权逻辑的认证密钥，生产环境必须使用长随机值。 |
| `APP_JWT_SECRET` | 登录 JWT 签名密钥，生产环境必须使用长随机值。 |
| `APP_ADMIN_USERNAME` | 初始管理员用户名，默认 `admin`。 |
| `APP_ADMIN_PASSWORD` | 初始管理员密码，生产环境必须显式设置。 |
| `APP_ACCESS_TOKEN_TTL_SECONDS` | 登录令牌有效期，默认 `604800`。 |
| `MIAOWAZZIMAGE_BASE_URL` | 对外访问地址，例如 `https://image.example.com`，反代部署时建议设置。 |
| `MIAOWAZZIMAGE_IMAGES_DIR` | 运行时图片目录。 |
| `MIAOWAZZIMAGE_IMAGE_THUMBNAILS_DIR` | 缩略图目录。 |
| `R2_ENDPOINT_URL` | Cloudflare R2 或 S3 兼容 endpoint。 |
| `R2_ACCESS_KEY_ID` | R2 access key ID。 |
| `R2_SECRET_ACCESS_KEY` | R2 secret access key。 |
| `R2_REGION` | R2 区域，通常为 `auto`。 |
| `R2_BUCKET` | R2 bucket 名称。 |

`config.example.json` 只作为公开示例和镜像构建默认配置。真实 `config.json` 已被忽略，不应提交到公开仓库。

## 接口

兼容 OpenAI 风格的图片接口：

```text
POST /v1/images/generations
POST /v1/images/edits
GET  /v1/models
```

调用示例：

```bash
curl -X POST "https://your-domain/v1/images/generations" \
  -H "Authorization: Bearer YOUR_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "gpt-image-2",
    "prompt": "A cinematic portrait, dramatic lighting",
    "n": 1,
    "size": "1:1"
  }'
```

Web 管理台使用 `/api/*` 接口，包括：

- `/api/me`
- `/api/accounts`
- `/api/admin/users`
- `/api/image-tasks`
- `/api/images`
- `/api/logs`
- `/api/settings`

这些接口均需要登录鉴权。

## 功能状态

| 功能 | 状态 | 说明 |
|:---|:---:|:---|
| OpenAI 兼容 `POST /v1/images/generations` | 已支持 | 用于图片生成，可通过 `n` 返回多张图片。 |
| OpenAI 兼容 `POST /v1/images/edits` | 已支持 | 可上传图片进行编辑。 |
| 面向图片工作流的 `POST /v1/chat/completions` | 已支持 | 已支持图片相关请求。 |
| 面向图片工作流的 `POST /v1/responses` | 已支持 | 已支持图片生成工具调用。 |
| `GET /v1/models` 接口 | 已支持 | 当前返回图片模型和兼容模型别名。 |
| 同时生成多张图片 | 已支持 | 后端与前端都支持多图生成。 |
| 前端图片工作台 | 已支持 | 支持图片生成、图片编辑、模型选择、历史记录与查看大图。 |
| 前端图片输入 / 参考图交互 | 已支持 | 支持参考图上传、预览、移除和编辑模式工作流。 |
| Codex 画图接口逆向 | 已支持 | 仅适用于具备相关订阅或额度的上游账号。 |
| Cherry Studio 接入 | 已支持 | 可作为绘图接口接入 Cherry Studio。 |
| New API 接入 | 已支持 | 可接入 New API。 |
| 账号池管理 | 已支持 | 支持列表、筛选、批量操作、导出、手动编辑、刷新和删除。 |
| 账号额度刷新与恢复时间同步 | 已支持 | 支持账号信息刷新，限流账号也会自动继续检查。 |
| 失效 Token 自动清理 | 已支持 | 可自动移除失效 Token。 |
| CPA 连接管理 | 已支持 | 支持 CPA 连接新增、修改、查询和删除。 |
| CPA 文件浏览与按需导入 | 已支持 | 支持远程文件列表读取、筛选、勾选并导入到本地号池。 |
| CPA 导入进度跟踪 | 已支持 | 支持导入进度展示与轮询更新。 |
| `sub2api` 连接管理与账号浏览 | 已支持 | 支持服务器新增、修改、删除、分组查询和账号列表读取。 |
| `sub2api` 导入 | 已支持 | 支持批量拉取 `access_token` 导入本地号池，并展示进度。 |
| Docker 自托管部署 | 已支持 | 支持 Docker Compose 部署，并提供多架构镜像构建配置。 |
| 兼容接口中的多参考图能力 | 已支持 | 支持在兼容接口中传入多张参考图。 |
| 更高级的 Token 调度策略 | 完善中 | 当前已有基础轮询与限流刷新机制，更复杂的调度策略仍在完善。 |
| Render / Vercel 等部署说明 | 待补充 | 当前主要以 Docker 部署为主。 |
| `/v1/complete` 文本补全与流式输出 | 已支持 | 已实现。 |
| 流式输出支持 | 已支持 | 已实现。 |
| 图片尺寸参数 | 待实现 | 仍需完善。 |
| 服务端图片 URL 缓存 | 已支持 | 已实现。 |
| `rt_token` 刷新 | 待实现 | 仍需完善。 |
| 代理配置功能 | 已支持 | 支持网页端配置全局 HTTP / HTTPS / SOCKS5 / SOCKS5H 代理，并应用到出站请求。 |
| Anthropic 协议支持 | 待实现 | 仍需完善。 |

## 数据脱敏

当前仓库按公开发布口径处理：

- `.env`、`.env.*`、`data/`、数据库文件、日志文件不入库。
- `config.json` 不再作为仓库文件跟踪，公开仓库只保留 `config.example.json`。
- `docker-compose.prod.yml`、`DEPLOY_LOCAL.md`、`deploy_overrides/` 作为本地部署文件忽略。
- Docker 构建上下文忽略 `.env`、`data/`、`config.json` 等本地敏感文件。
- 文档和示例配置只保留占位符，不包含真实数据库密码、Redis 密码、R2 密钥、账号 token 或管理员密码。

如果这些密钥曾经用于真实服务器，并且仓库历史已经对外公开过，建议立即轮换：

- `MIAOWAZZIMAGE_AUTH_KEY`
- `APP_JWT_SECRET`
- `APP_ADMIN_PASSWORD`
- 数据库密码
- Redis 密码
- R2/S3 access key
- 上游账号 token 和用户 API Key

## 发布到 GitHub 前检查

发布前建议执行：

```bash
git status --short
git grep -n -I -i -E "(secret|token|password|api[_-]?key|authorization|bearer|DATABASE_URL|REDIS_URL|R2_SECRET_ACCESS_KEY)"
```

发布前再确认：

- `.env` 没有被跟踪。
- `data/`、数据库、日志、图片和缩略图没有被跟踪。
- `config.json` 已从 Git 跟踪中移除。
- `docker-compose.prod.yml` 中没有真实域名、内网地址、服务器路径或密码。
- 文档截图没有暴露账号 token、邮箱、域名、用户信息或后台地址。
- 默认管理员密码没有出现在任何已跟踪文件中。
- `/health` 已移除，不再公开暴露账号池运行信息。

## 许可证

本项目使用 MIT License，详见 [LICENSE](LICENSE)。
