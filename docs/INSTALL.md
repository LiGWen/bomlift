# BOMLift 安装与部署说明

BOMLift 是一个 Next.js 15 全栈应用，**零原生依赖**，有三种跑法：本地开发、Docker、任意 Node 主机。不配置任何环境变量也能完整使用（解析、导出、内置样例、免费额度都可用）。

## 1. 环境要求

| 项目 | 要求 |
|---|---|
| Node.js | **20.9 及以上**（推荐 22 LTS） |
| 包管理 | npm（仓库带 `package-lock.json`） |
| 内存 | 约 350 MB 起 |
| 系统 | Windows / macOS / Linux 均可；无需 Python、LibreOffice、OCR、Cairo 等 |
| 数据库 | 不需要。用量存 JSON 文件 `.data/store.json` |

> 开发相关的可选脚本（`npm run samples` / `assets` / `promo`）需要 Python 3 + `reportlab` + `pillow`；`npm run shots` 需要本机装有 Chrome 和 Playwright。运行应用本身不需要这些。

## 2. 本地运行（最快）

```bash
git clone https://github.com/LiGWen/bomlift.git
cd bomlift
npm install
cp .env.example .env.local      # 可选：不配也能跑
npm run dev                     # http://localhost:3000
```

- 首页 `/`：产品介绍页
- `/app`：提取工作台
- `/pricing`：套餐与兑换
- `/api/health`：健康检查（返回 `{ ok: true, features: {...} }`）

## 3. 生产运行

```bash
npm ci
npm run build
npm start                       # 默认 3000 端口
```

自定义端口：`PORT=8080 npm start`（或 `npx next start -p 8080`）。`next.config.ts` 已开启 `output: "standalone"`，可以用 `node .next/standalone/server.js` 方式跑最小产物。

### 一键验证

```bash
npm test        # 解析器 7 项断言（用内置 PDF 样例，不需要起服务）
npm run verify  # npm test + next build
```

服务起来之后可以做端到端冒烟测试（会把 5 个样例都解析一遍、测试 CSV/XLSX/JSON 导出、额度 402、非 PDF 415）：

```bash
npm run smoke                 # 默认打 http://127.0.0.1:3000
BASE_URL=http://127.0.0.1:8080 npm run smoke   # 或 node tests/smoke.mjs http://主机:端口
```

## 4. Docker 部署（推荐给公司内网）

```bash
docker compose up -d --build
# 打开 http://localhost:3000
```

- `Dockerfile` 是多阶段构建（`node:22-alpine`），只复制 standalone 产物与静态资源，内置 `HEALTHCHECK` 打 `/api/health`。
- `docker-compose.yml` 把 `./data` 映射到容器内 `/app/.data`，重启容器后用量/额度不丢。
- 改端口：改 `docker-compose.yml` 里的 `ports: "8088:3000"`。
- 查看日志：`docker compose logs -f`。

不用 Compose 时：

```bash
docker build -t bomlift .
docker run -d --name bomlift -p 3000:3000 -v bomlift-data:/app/.data bomlift
```

## 5. 环境变量

全部可选，从 `.env.example` 复制一份改即可。生产环境直接配在主机 / 容器环境里。

| 变量 | 默认值 | 说明 |
|---|---|---|
| `NEXT_PUBLIC_APP_URL` | `http://localhost:3000` | 对外访问地址。用于 SEO 的 canonical、sitemap、Stripe 支付后的回跳地址。**上线一定要改成真实域名。** |
| `BOMLIFT_DATA_FILE` | `.data/store.json` | 用量/用户数据 JSON 文件路径（相对项目根或绝对路径）。容器里建议放在挂载卷下。 |
| `BOMLIFT_FREE_PAGES` | `10` | 免费用户每月可用页数。 |
| `BOMLIFT_PRO_PAGES` | `500` | Pro 用户每月可用页数。 |
| `NEXT_PUBLIC_REPO_URL` | `https://github.com/LiGWen/bomlift` | 页脚展示的仓库地址。 |
| `STRIPE_SECRET_KEY` | 未设置 | Stripe 密钥。和 `STRIPE_PRICE_ID` 同时设置才会启用真实结账；未设置时点升级会提示“演示模式”。 |
| `STRIPE_PRICE_ID` | 未设置 | Pro 订阅的 Stripe Price ID。 |
| `STRIPE_WEBHOOK_SECRET` | 未设置 | Stripe webhook 验签密钥。 |
| `BOMLIFT_PRO_KEYS` | 未设置 | 逗号分隔的手工兑换码，在 `/pricing` 的 Redeem 框使用。 |
| `LLM_API_KEY` | 未设置 | **可选**。OpenAI 兼容接口的 key。设置了它才会对置信度为 low 的表做修复。 |
| `LLM_BASE_URL` | `https://api.openai.com/v1` | 兼容接口的 base URL（也可指向本地 Ollama / vLLM / OneAPI）。 |
| `LLM_MODEL` | `gpt-4o-mini` | 模型名。 |

> 修改 `.env.local` 后需要重启 `npm run dev` / 重新 `npm run build` 才会生效（`NEXT_PUBLIC_*` 是构建期内联的，生产部署改了必须重新构建）。

## 6. 配置 Stripe（可选）

1. 在 Stripe Dashboard 建一个产品（如 “BOMLift Pro”）和一个周期性价格，拿到 `price_...`。
2. 设置环境变量：
   ```bash
   STRIPE_SECRET_KEY=sk_live_...      # 测试用 sk_test_...
   STRIPE_PRICE_ID=price_...
   STRIPE_WEBHOOK_SECRET=whsec_...
   NEXT_PUBLIC_APP_URL=https://bomlift.example.com
   ```
3. 建一个 webhook endpoint 指向 `https://你的域名/api/webhook/stripe`，订阅事件：`checkout.session.completed`、`customer.subscription.updated`、`customer.subscription.deleted`、`customer.subscription.paused`。
4. 本地联调可以用 Stripe CLI：
   ```bash
   stripe listen --forward-to localhost:3000/api/webhook/stripe
   stripe trigger checkout.session.completed
   ```
5. 没有 Stripe 也能卖 Pro：用 `BOMLIFT_PRO_KEYS` 发兑换码即可，`/api/redeem` 不依赖 Stripe。

## 7. 反向代理（Nginx 示例）

```nginx
server {
    listen 80;
    server_name bomlift.example.com;
    client_max_body_size 30m;          # 上传上限 25MB，留余量

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 120s;        # 大 PDF 解析需要时间
    }
}
```

HTTPS 用 certbot / Caddy 均可。上了 HTTPS 后 PWA 安装与 Service Worker 才会生效（`localhost` 除外）。

## 8. 数据与备份

- 所有持久数据只有一个文件：`BOMLIFT_DATA_FILE`（默认 `.data/store.json`）。内容是按匿名用户 `bl_uid` 记录的套餐、周期、已用页数，以及 Stripe 客户/订阅映射。
- **备份**：直接复制该文件；或在 Docker 里备份 `./data` 目录。
- **清空**：删除该文件重启即可（所有人回到匿名 Free）。
- **多实例 / 无状态平台（如 Vercel）**：Serverless 文件系统不持久也不共享。要么挂持久卷，要么把 `lib/store.ts` 的 5 个导出函数（`getOrCreateUser` / `getUser` / `consumePages` / `setPlan` / `setPlanByCustomer`）换成数据库实现。上传的 PDF 本身不会被保存到磁盘。

## 9. 可选：大模型兜底

```bash
LLM_API_KEY=sk-...
LLM_BASE_URL=https://api.openai.com/v1
LLM_MODEL=gpt-4o-mini
```

触发条件：某张表的置信度为 `low`。发送内容：该表的原始文本行（不含 PDF 二进制）。采用条件：返回的列数与表头一致、行数不少于原来的 60%；否则保留原结果，仅在检查项里注明尝试过。结果会多一个 `engine: "rules+llm"`，检查项里出现 `llm-repair`。

## 10. 故障排查

| 症状 | 处理 |
|---|---|
| `npm install` 报 Node 版本错误 | 升级到 Node ≥ 20.9（`node -v` 检查）；用 nvm / fnm 切换。 |
| 页面 500 或构建报找不到 `pdfjs-dist` | 确认 `next.config.ts` 里 `serverExternalPackages` 包含 `pdfjs-dist`、`exceljs`、`stripe`，并删除 `.next` 重新 `npm run build`。 |
| 上传后一直转圈最后超时 | 反向代理读超时太短或文件过大；调大 `proxy_read_timeout`，确认文件 ≤ 25MB。 |
| 所有 PDF 都提示 Scanned | 该 PDF 确实没有文字层（比如扫描仪直出）；用 `pdftotext file.pdf -` 自查是否能出字。 |
| 额度一直是 0/0 或重置 | 检查 `.data/store.json` 是否可写；Docker 下确认卷挂载到 `/app/.data`；检查 `BOMLIFT_FREE_PAGES`。 |
| 点升级没有跳转 Stripe | 未配置 `STRIPE_SECRET_KEY` / `STRIPE_PRICE_ID`，界面会走演示提示；配好重启并重新构建。 |
| 支付成功但额度没变 | 看 webhook 是否送达（Stripe Dashboard → Webhooks），核对 `STRIPE_WEBHOOK_SECRET` 和 `NEXT_PUBLIC_APP_URL`。 |
| PWA 无法安装 | 必须 HTTPS（或 localhost）且为生产构建（`npm start`），开发模式不注册 Service Worker。 |
| 想彻底重来 | 删 `.data/store.json` 与 `.next`，重新 `npm run build`。 |

## 11. 重新生成素材（开发用）

```bash
npm run samples   # Python + ReportLab 重新生成 5 个样例 PDF
npm run assets    # Python + Pillow 生成 PWA 图标与 OG 图
npm run shots     # Playwright 驱动本机 Chrome 截图到 assets/screens/（需先启动服务）
npm run promo     # 合成宣传动图 assets/promo.gif
```

---

相关文档：[产品介绍](PRODUCT.md) · [使用说明](USAGE.md) · [安卓说明](ANDROID.md) · 返回 [README](../README.md)
