# 交付说明：深圳六年级 AI 家教平台（Web Demo）

- 工作项：issue-1796827132477482384（来源：本地，外部 ID：无）
- 交付角色：交付汇总（后端服务、数据与 API）
- 交付对象：任务工作区源码 + 报告（仓库未绑定，不涉及 Git Token / PR）
- 本轮性质：人工要求「补充细心，重试跑当前节点」——在现有工作区就地复跑构建、测试与真实接口冒烟，未改动业务代码
- 交付结论：**PASS** —— 当前工作区源码可本地运行，AC-1 ~ AC-9 均有可复现证据；本轮真实执行 `npm test` 17/17、`npm run verification` 15/15、`npm run build` 成功、独立冒烟通过

---

## 1. 本轮真实复跑记录（2026-12-15）

| # | 命令 / 操作 | 真实结果 |
|---|---|---|
| 1 | `node -v` / `npm -v` | v22.23.5 / 10.9.9（满足 `engines >=22.5`） |
| 2 | `npm install` | 成功，安装 160 个包（npm 报告 4 个依赖告警，见 §5） |
| 3 | `npm test`（`pretest` 先构建） | **17 passed / 0 failed**（含 `security.scan` 2 项） |
| 4 | `npm run build` | 成功：`index-CMDo-hwB.js` 195.53 kB、`index-DI0U6eVA.css` 9.08 kB |
| 5 | `npm run verification` | **15 项通过 / 0 失败**，写入 `docs/verification/api-verification.json`（`generatedAt=2026-12-15T16:46:19.640Z`） |
| 6 | 凭证/密钥扫描 `grep student123\|parent123\|sk-… web/src web/dist` | 0 命中（前端源码与构建产物均无明文口令/密钥形态串） |
| 7 | 独立进程冒烟（临时 `DATA_DIR` + 独立端口） | `/api/health` → `{ok:true, db:"ok", llm:"mock"}`；`student_a` 登录 200；`/api/subjects` 返回四科且教材名正确；`/api/quiz` 取题响应不含 `answer` 字段 |

> 说明：上述结果为本节点在交付前对当前工作区实际执行所得，未沿用上游报告结论；`data/app.db` 演示数据未被测试改动（自动化用全新临时目录）。

### 1.1 自动化测试用例（`npm test` 17 项）

覆盖：health 与 Mock 模式不泄露密钥；三角色登录与角色；四科教材/知识点；四科完整闭环（取题→判分→错题→复习）；标准答案判分；A/B 档案隔离；家长只读且看两孩；Mock 下 tutor 全接口；非法上传 400；积分与勋章阈值；清除后归零且账号/题库保留；quiz 不含答案；跨科/不存在/重复题号 400 且不发分；复习服务端判分且奖励一次性；上传失败清理与家长清除；`security.scan` 口令/密钥不落前端产物与日志。

---

## 2. 交付物清单

仓库未绑定，交付内容全部位于任务工作区根目录（`/workspace`）：

### 2.1 源码

| 路径 | 说明 |
|---|---|
| `package.json` / `package-lock.json` | 依赖与脚本（seed/build/start/dev/test/verification/reset） |
| `server/`（32 个 JS 文件） | Express 5 后端：`index.js`、`app.js`、`config.js`；`db/`（schema/seed/helpers）；`middlewares/`；`llm/`（gateway + OpenAI/mock provider）；`services/`（auth/subject/tutor/quiz/review/progress/reward/data）；`routes/`（auth/subjects/tutor/quiz/wrongbook/progress/parent/rewards/media/data） |
| `web/` | React 18 + Vite 5 前端：`src/pages/{Login,StudentApp,ParentApp}.jsx`、`src/components.jsx`、`src/api.js`、`src/styles.css`、`src/state/AuthContext.jsx`、`public/audio/english-demo.wav`（跟读占位音频） |
| `web/dist/` | 前端构建产物（`index.html`、`assets/index-CMDo-hwB.js`、`assets/index-DI0U6eVA.css`、`audio/`） |
| `test/` | `api.acceptance.test.js`、`security.scan.test.js` |
| `scripts/` | `dev.js`、`reset.js`、`verification.js` |
| `data/` | 本地演示库 `app.db`（SQLite，预置种子数据）与 `uploads/` |
| `.env.example` / `.gitignore` / `README.md` | 配置样例、忽略规则、运行说明 |

### 2.2 报告与证据

| 路径 | 说明 |
|---|---|
| `delivery.md` | 本交付说明 |
| `README.md` | 运行指南、演示账号、模型配置、验收对照 |
| `implementation.md` | 实现报告（架构、数据模型、能力、与设计偏差） |
| `test-report.md` | 测试验证报告（自动化/对抗/浏览器 E2E） |
| `review.md` | 独立评审报告（复核轮，结论 PASS） |
| `design.md` / `requirement.md` | 设计与需求文档 |
| `docs/verification/api-verification.json` | 本轮真实 API 验证记录（15 项全通过） |
| `docs/verification/01…14-*.png` | 14 张 PC/H5 黑盒截图 |

### 2.3 MR / 分支 / 提交

- 仓库**未绑定**，本节点按约定交付工作区源码与报告，无需 Git Token，不执行推送或创建 PR。
- 上游「发起 MR」节点因运行环境 CLI 安装失败（`opencode-linux-arm64-musl` 平台不匹配）未产出 `mr-body.md`，因此**无 MR/PR 链接、分支名、提交 SHA 可写**；工作区也非 Git 仓库。此项如实记录为限制，不影响本地 Demo 交付。

---

## 3. 验收标准对照（AC-1 ~ AC-9）

| AC | 结论 | 证据 |
|---|---|---|
| AC-1 账号与隔离 | 通过 | 三角色登录、错口令 401；A/B 档案隔离；家长只读、可看两孩；越权 403（测试 + 冒烟） |
| AC-2 四科切换 | 通过 | `/api/subjects` 返回 语文·人教版 / 数学·北师大版 / 英语·上海教育出版社 / 科学·深圳六年级上册通用，各 3 知识点（冒烟实测） |
| AC-3 学习闭环 | 通过 | 取题（无答案）→ 提交判分 → 错题入本 → 复习 → 服务端判分/标记掌握；四科均覆盖 |
| AC-4 拍照搜题 | 通过（Demo） | 图片上传 + 魔数校验 + 鉴权回读；可辅以文字题目 |
| AC-5 作文/阅读/跟读 | 通过（Demo） | 作文提纲/点评、阅读思路结构化返回；跟读示范音频占位 + 浏览器录音 + 无权限中文提示 |
| AC-6 错题/复习/激励 | 通过 | 错题按科展示；复习 todo 不泄答案；积分/勋章阈值 20/50/100 一次性解锁 |
| AC-7 Mock/异常 | 通过 | 无 Key 全 Mock；坏配置降级 `source=fallback` + 中文提示，不白屏 |
| AC-8 数据与合规 | 通过 | 首次进入授权弹窗；`confirm=CLEAR` 才清除；口令/密钥不落前端产物与日志（`security.scan`） |
| AC-9 本地运行 | 通过 | `npm install && npm run seed && npm run dev` 单命令起服；PC/H5 主流程可跑 |

---

## 4. 运行方式

```bash
npm install
npm run seed          # 初始化预置账号/四科/知识点/72 道内置题（幂等）
npm run dev           # http://localhost:3000 （默认 Mock 模式，无需密钥）
# 可选：
npm test              # 构建 + 17 项契约/验收/安全扫描
npm run verification  # 15 项真实 API 验证
npm run reset         # 演示前重置本地数据
```

演示账号（口令见 `README.md`）：`student_a` / `student_b`（口令 `student123`）、`parent`（口令 `parent123`）。登录页只列用户名，不预填口令。

---

## 5. 已知限制与未覆盖范围

**功能/能力限制（Demo 范围）**
- 真实 LLM 成功路径未在本环境验证（无有效密钥/外网）；已验证 Mock 与「坏配置/超时 → fallback」降级。
- Mock 模式**无视觉理解**：拍照搜题建议配合文字题目演示。
- 英语跟读为占位示范音频 + 浏览器 `MediaRecorder` 录音回放；真实语音识别/口语评分未实现（二期）。
- 真实麦克风录音成功路径未在本环境验证（无麦克风权限），仅验证占位音频加载与权限失败提示。
- 客观题判分；作文/阅读为辅导不判分；批改解析采用题库内置解析（保证确定性）。
- 复习任务答错会累加 `wrong_count`，且刷新计划不会把该题重新生成为 todo；「标记已掌握」为手动操作、无答题校验。
- 微信小程序、注册/找回、支付、跨设备同步、周报导出均为二期，不在本次范围。

**环境/依赖**
- `npm install` 报告 4 个依赖告警（2 moderate / 2 high），来自开发依赖链；未执行 `npm audit fix --force`（会引入破坏性升级，超出本节点范围），建议后续按需升级。
- 依赖本机 Node.js ≥ 22.5（使用内置 `node:sqlite`）；启动有 `ExperimentalWarning: SQLite` 属正常提示。

**证据完整性**
- `test-report.md` 引用的 `.agentflow/browser/e2e-*.png` 与独立对抗脚本 `independent-check.mjs` 在当前工作区已不存在（临时目录被清理）；本次交付以 `docs/verification/` 14 张截图、`api-verification.json` 及本节点本轮实跑结果为证据。
- 上游 MR 节点因环境 CLI 平台不匹配失败，无 MR/PR/提交 SHA（见 §2.3）。

---

## 6. 交付判定

当前工作区源码可本地运行，四科学习闭环、拍照搜题、作文/阅读/跟读、错题/复习/激励、家长端概况与周报、Mock 兜底与异常提示、数据合规与清除均具备并可复现；本轮 `npm test` 17/17、`npm run verification` 15/15、`npm run build` 成功、独立冒烟通过。剩余为二期能力与上述非阻断限制，建议按 §5 在后续迭代处理。
