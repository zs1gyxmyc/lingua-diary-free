# 多语种日记 — 自部署版

沉浸式多语言日记应用，在每日记录中深度解析语法与表达。本版本完全免费开源，支持自部署到 Vercel + Supabase。

## 技术栈

- **框架**: Next.js 16 (App Router)
- **认证**: [Clerk](https://clerk.com)
- **数据库**: PostgreSQL via [Drizzle ORM](https://orm.drizzle.team)（推荐使用 [Supabase](https://supabase.com)）
- **AI**: 用户自带 OpenAI-compatible API Key（OpenAI / DeepSeek / Groq 等均可）
- **部署**: [Vercel](https://vercel.com)

## 快速部署

### 1. 创建 Clerk 应用

1. 前往 [clerk.com](https://clerk.com) 注册并创建新应用
2. 在 **API Keys** 页面获取：
   - `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`
   - `CLERK_SECRET_KEY`

### 2. 创建 Supabase 数据库

1. 前往 [supabase.com](https://supabase.com) 创建新项目
2. 进入 **Settings → Database → Connection string**
3. 选择 **Transaction pooler** 模式（Port 6543），复制连接字符串
4. 即为 `DATABASE_URL`（末尾加 `?pgbouncer=true`）

### 3. 部署到 Vercel

1. Fork 本仓库
2. 在 [vercel.com](https://vercel.com) 导入项目
3. 在 **Environment Variables** 中添加：
   ```
   NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_live_...
   CLERK_SECRET_KEY=sk_live_...
   DATABASE_URL=postgresql://postgres.[ref]:[password]@aws-0-[region].pooler.supabase.com:6543/postgres?pgbouncer=true
   ```
4. 点击 Deploy

数据库 schema 会在首次部署时通过 `db:migrate` 自动创建。

### 4. 本地开发

```bash
cp .env.example .env
# 填入上面的三个环境变量

bun install
bun run db:push    # 创建数据库表
bun dev
```

## 配置 AI API

登录后进入 **设置 → API 来源设置**，配置：

- **翻译**：选择 MyMemory（免费，无需 Key）或自定义 OpenAI-compatible 接口
- **AI 问答 & 语法**：填写 Base URL + API Key + 模型名（如 `gpt-4o-mini`、`deepseek-chat`）
- **词典**：选择 Free Dictionary（英语免费）或自定义接口
- **TTS 朗读**：选择浏览器内置、Google TTS 或 OpenAI TTS

API Key 仅存储在用户本地浏览器，不上传服务器。

## 功能

- 每日写日记，自动翻译成多种目标语言
- 逐词点击查释义、发音、例句，一键保存生词
- AI 语法精讲 + 卡片问答
- 历史日记管理（编辑、锁定、导出）
- 播客模式：将日记朗读成沉浸式音频
- PWA 支持，可添加到主屏幕
