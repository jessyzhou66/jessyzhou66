# 深圳六年级 AI 家教平台（Web Demo）

面向深圳本地 2 名六年级学生与 1 位家长的本地可运行 AI 家教 Demo，支持 PC/H5。
覆盖 语文（人教版）、数学（北师大版）、英语（深圳 2026 新版·上海教育出版社）、科学（深圳六年级上册通用）四科，
跑通「AI 问答/拍照搜题 → 闯关练习 → 即时批改+解析 → 错题本/复习计划 → 学习档案/家长周报 → 积分勋章」闭环。

> 微信小程序、真实语音识别/评分、注册找回、支付等为二期，不在本期范围。

## 1. 环境要求

- Node.js **>= 22.5**（本机验证：v22.23.5，使用内置 `node:sqlite`）。
  启动时可能出现一条 `ExperimentalWarning: SQLite is an experimental feature`，属正常提示，不影响运行。
- 无需安装数据库；数据保存在本地 `data/app.db`（SQLite，WAL 模式）。

## 2. 快速开始

```bash
npm install
npm run seed     # 初始化/更新预置账号、科目、知识点与 72 道内置题（幂等）
npm run dev      # 单命令构建前端（若缺失）并启动 API + SPA，默认 http://localhost:3000
```

浏览器访问 `http://localhost:3000` 即可。

其他命令：

```bash
npm start          # 直接启动（需已存在 web/dist 构建产物）
npm run build      # 构建前端到 web/dist
npm test           # 先构建前端，再跑契约/验收测试与 security.scan（node:test + supertest）
npm run verification   # 生成真实 API 验证记录到 docs/verification/api-verification.json
npm run reset      # 清空本地数据并按种子重建（演示前重置）
```

## 3. 演示账号（预置）

| 角色 | 账号 | 口令 | 说明 |
|---|---|---|---|
| 学生 A | `student_a` | `student123` | 仅本人学习档案 |
| 学生 B | `student_b` | `student123` | 与 A 完全隔离 |
| 家长 | `parent` | `parent123` | 预绑定 A、B，只读查看两人概况/周报 |

口令可通过 `.env` 的 `DEMO_PASSWORD_STUDENT` / `DEMO_PASSWORD_PARENT` 覆盖后再执行 `npm run seed`。
登录页只列用户名、不预填也不回填口令，口令需演示者手工输入；服务端仅存 scrypt 哈希。
`npm test` 的 `security.scan` 会扫描前端源码、`web/dist` 构建产物与本地日志，断言不含预置口令和密钥值；接口响应与日志也不会包含口令。

## 4. 大模型配置与 Mock 兜底

复制 `.env.example` 为 `.env`（可选）。默认不配置密钥即进入 **Mock 演示模式**，全部 AI 能力可用。

```bash
LLM_BASE_URL=https://api.openai.com/v1   # 兼容 OpenAI 的 /chat/completions 接口
LLM_API_KEY=sk-xxxx
LLM_MODEL=gpt-4o-mini
LLM_TIMEOUT_MS=20000
```

- 未配置 `LLM_BASE_URL`/`LLM_API_KEY`：直接使用 Mock，响应 `source=mock`。
- 配置后调用失败或超时（20s）：自动降级 Mock，响应 `source=fallback` 并带中文提示，页面不会白屏。
- 批改始终以**题库标准答案**为准，解析使用题库内置解析；模型仅用于讲解类内容，避免主观判分不可靠。
- `/api/health` 仅返回 `llm: mock|llm`，不泄露任何密钥。

## 5. 功能与验收对照

| 验收项 | 实现 |
|---|---|
| AC-1 账号与隔离 | 3 个预置账号；会话 Cookie；学生数据按会话 `studentId` 隔离；家长只读且预绑定 2 孩子 |
| AC-2 四科切换 | `/api/subjects` 返回 4 科与教材名，前端科目标签 + 知识点 |
| AC-3 学习闭环 | 问答/题图 → 讲解；`/api/quiz` 取题（**不含答案**）→ 提交判分 → 错题入本 → 生成复习计划 → 标记完成 |
| AC-4 拍照搜题 | `multipart` 图片上传（≤5MB，jpg/png/webp），经鉴权 `/api/media/:id` 回读；可辅以文字题目 |
| AC-5 作文/阅读/跟读 | 语文作文辅导、阅读辅导结构化返回；英语口语跟读含示范音频占位 + 浏览器录音回放，权限不可用有提示 |
| AC-6 错题/复习/激励 | 错题本按科目查看；复习任务需提交答案、由服务端按题库标准答案判分后才标记掌握；每个任务只计一次积分，20/50/100 分解锁初学鸭/勤学鸭/博学鸭 |
| AC-7 Mock 与异常 | 无 Key 全量 Mock；坏配置/超时降级 `fallback` 并可见提示 |
| AC-8 数据与合规 | 首次进入家长授权提示；学生端与家长端均可一键清除可见学习数据（账号/题库保留）；密码/密钥不进前端源码与产物，并由 `security.scan` 校验 |
| AC-9 本地运行 | `npm run dev` 单命令启动；375px 与 1280px 均可完成主流程 |

## 6. 目录结构

```
server/              Express 应用：config、db(schema/seed)、middlewares、services、routes、llm 网关
web/                 Vite + React SPA（构建产物 web/dist 由 Express 托管）
  public/audio/      英语跟读占位示范音频
test/                API 契约与验收自动化用例
scripts/             dev / reset / verification
docs/verification/   真实运行截图与 API 验证记录
data/                本地数据库与上传文件（gitignore，可用 npm run reset 清除）
```

## 7. 安全与合规

- 密码 scrypt + 随机盐、恒定时间比较；会话 token 仅存 SHA-256 哈希。
- 上传文件随机命名、白名单 MIME + 魔数校验、大小限制；非法请求会清理已落盘文件，不进入公开静态目录，经鉴权接口回读。
- 全部 SQL 使用参数绑定；请求日志仅记录 method/path/status/耗时/角色，不含 body、Cookie、图片内容。
- 儿童信息最小化：仅昵称与学习记录；首次进入展示授权与最小化说明；支持一键清除。
- 生产环境部署需：HTTPS + Cookie `Secure`、更换预置口令并接入正式账号体系；本地 Demo 使用随机会话 token（数据库仅存哈希），不依赖 Cookie 签名密钥。

## 8. 已知限制（Demo 范围）

- 客观题判分；作文/阅读为辅导不判分（符合需求定位）。
- Mock 无视觉理解，拍照搜题建议配合文字题目演示；配置支持视觉的 OpenAI 兼容模型时，题目图片会以 base64 随请求发送。
- 录音/语音识别依赖浏览器能力，无麦克风权限时给出友好提示。
- 家长周报为页面视图，导出为二期。
