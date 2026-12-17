# 实现报告：深圳六年级 AI 家教平台（Web Demo）

- 工作项：issue-1796827132477482384（本地）
- 领域：后端服务、数据与 API
- 节点：开发实现
- 上游输入：`requirement.md`、`design.md`
- 仓库：未绑定 → 在任务工作区新建项目交付源码
- 结论：需求 AC-1 ~ AC-9 均已实现并通过真实运行验证；针对独立评审提出的 B1/B2/B3 等阻断问题已返工修复，`npm test` 17/17 通过（含 `security.scan`），`npm run verification` 15/15 通过，构建产物复扫无明文口令。

---

## 1. 实现概览

按 `design.md` 的技术选型与接口契约，从零搭建单仓前后端项目，一条命令本地启动：

- 运行时：Node.js 22.23.5（内置 `node:sqlite`、`fetch`、`AbortSignal`）
- 后端：Express 5 + `cookie-parser` + `multer` 2.x
- 数据库：SQLite（`DatabaseSync`，WAL），单文件 `data/app.db`
- 前端：React 18 + Vite 5 + 原生 CSS（响应式，无 UI 库）
- 大模型：OpenAI 兼容网关 + Mock 兜底 + 失败自动降级
- 测试：`node:test` + `supertest`
- 浏览器黑盒：本运行自带 Chromium（Playwright MCP）

**未使用**任何真实密钥；默认即为 Mock 演示模式，可完全离线演示。

## 2. 交付文件（新增）

```
package.json / package-lock.json / .env.example / .gitignore / README.md
server/
  index.js, app.js, config.js
  db/{schema.sql, index.js, helpers.js, seed.js}
  middlewares/{session.js, upload.js, errorHandler.js}
  llm/{gateway.js, prompts.js, provider/openai.js, provider/mock.js}
  services/{authService, subjectService, tutorService, quizService, reviewService, progressService, rewardService, dataService}.js
  routes/{auth, subjects, tutor, quiz, wrongbook, progress, parent, rewards, media, data}.js
web/
  index.html, vite.config.js
  public/audio/english-demo.wav        # 英语跟读占位示范音频（程序生成的正弦波 wav）
  src/{main.jsx, App.jsx, api.js, components.jsx, styles.css}
  src/state/AuthContext.jsx
  src/pages/{Login, StudentApp, ParentApp}.jsx
test/api.acceptance.test.js, test/security.scan.test.js
scripts/{dev.js, reset.js, verification.js}
docs/verification/                     # 14 张黑盒截图 + api-verification.json
implementation.md                      # 本文件
```

## 3. 关键实现说明

### 3.1 数据模型
按设计第 4 章建表：`users`、`parent_bindings`、`sessions`、`subjects`、`topics`、`questions`、`attempts`、`wrong_items`、`review_plans`、`review_tasks`、`conversations`、`messages`、`media`、`rewards`。
- 正确率/薄弱点实时由 `attempts` 聚合，不冗余落表。
- `sessions` 仅存 token 的 SHA-256；`wrong_items.resolved` 支持复习后标记掌握。

### 3.2 种子数据（`npm run seed`，幂等 upsert）
- 3 个预置账号（`student_a`/`student_b`/`parent`），scrypt+salt 存库，parent→A,B 绑定。
- 4 科：语文·人教版 / 数学·北师大版 / 英语·深圳2026新版（上海教育出版社）/ 科学·深圳六年级上册通用。
- 12 个知识点（每科 3 个）× 6 题 = **72 道**客观题（single/judge/fill/numeric），均含标准答案与内置解析。
- A/B 各初始化 0 积分奖励行。

### 3.3 后端能力
- **Auth**：登录/登出/`me`；HttpOnly + SameSite=Lax Cookie（7 天）；登录简单限流（>10 次/分返回 429）。
- **Tutor**：`ask`、`search-question`（multipart 图片）、`writing`、`reading`、`speaking`；统一走 LLM 网关，返回结构化字段与 `source`；上传做魔数校验，后续校验失败会清理已落盘文件；配置视觉模型时图片以 base64 随请求发送。
- **LLM 网关**：无 Key → `mock`；有 Key 调用 `/chat/completions`（20s 超时）→ `llm`；异常/超时 → 降级 `fallback` 并带中文提示。
- **Quiz**：取题剥离 `answer`/`builtin_analysis`；提交时服务端校验题号存在且属于请求科目、拒绝重复题号，科目/知识点以服务端校验结果写入 attempts；无有效题目不发放完成奖励；判分归一化（NFKC 全半角、去空白、大小写）与数值容差 1e-6。
- **WrongBook/Review**：按科目查错题、标记掌握；按未掌握错题生成复习计划（替换 todo、保留 done），未完成任务不返回标准答案；完成任务须提交答案，服务端按题库标准答案判分后才更新 `resolved`，奖励按任务一次性发放（`review_tasks.rewarded`），状态回退不重复计分。
- **Progress/Parent**：按科目聚合练习数/正确率/薄弱点（accuracy<0.7 且练习≥2）/时间线；家长只读查看两孩子概况与按 ISO 周汇总的周报。
- **Rewards**：答对 +2/题、完成一轮 +5、复习任务首次完成 +3；20/50/100 分解锁初学鸭/勤学鸭/博学鸭。
- **Media**：图片随机命名存 `data/uploads/`，经 `/api/media/:id` 鉴权回读（学生仅本人、家长限已绑定孩子）。
- **Data**：`{confirm:'CLEAR'}` 清除本角色可见学习数据并删除上传文件，保留账号/题库。

### 3.4 前端页面
登录页（列出演示账号，口令见 README）、学生工作台（四科标签 + 首页/问答/拍照搜题/作文/阅读/口语/闯关/错题本/复习计划/学习档案/积分勋章）、家长工作台（概况 + 周报）。
含 `CompanionDuck` 内联 SVG 动效、首次进入家长授权弹窗、来源角标（AI/演示/降级/题库）、空/加载/错误态、375–1440px 响应式。

### 3.5 安全与合规
演示口令只保留在服务端 seed 与 README，登录页不预填/不回填口令，`web/src` 与重建后的 `web/dist` 复扫均无明文口令；`npm test` 内置 `security.scan` 扫描前端源码、构建产物与日志；密钥仅服务端 env；会话只存哈希；上传白名单 + 魔数校验 + 5MB 限制 + 随机文件名 + 失败清理 + 非公开静态目录；全部 SQL 参数绑定；请求日志仅 method/path/status/耗时/角色；儿童信息最小化 + 授权提示 + 学生/家长双端一键清除。

## 4. 验证（真实执行结果）

### 4.1 自动化测试 `npm test`

```
ok 1  - health returns ok and mock llm mode without secrets
ok 2  - AC-1: three preset accounts can log in and role is correct
ok 3  - AC-2: four subjects with correct textbooks and topics
ok 4  - AC-3/AC-6: four subjects full loop (quiz -> grade -> wrongbook -> review)
ok 5  - AC-3: correct answers are graded correct using standard answers
ok 6  - AC-1: student A data is isolated from student B
ok 7  - AC-1/FR-15: parent is read-only and sees both students
ok 8  - AC-4/AC-5/AC-7: tutor endpoints work in mock mode
ok 9  - AC-7: invalid upload type is rejected with readable error
ok 10 - AC-6: rewards accumulate and badge thresholds work
ok 11 - AC-8: data clear resets learning data but keeps accounts and question bank
ok 12 - security: quiz payload never contains answer field
ok 13 - security: quiz submit rejects cross-subject and nonexistent ids without awarding points
ok 14 - security: review grading is server-side and rewards are one-time
ok 15 - security: failed upload removes orphan file and parent can clear demo data
ok 16 - security.scan: preset passwords and API keys must not leak into frontend source or build output
ok 17 - security.scan: local request logs must not contain preset passwords
# tests 17  # pass 17  # fail 0
```

覆盖点：三角色登录与错误口令 401、四科教材名精确匹配、四科完整闭环、正确答案判分、A/B 档案隔离、家长只读越权 403、Mock 全能力、非法上传 400、积分与勋章阈值、清除后归零且账号题库保留、quiz 响应无答案字段；新增跨科/不存在/重复题号拒绝且不发分、复习服务端判分与一次性积分、失败上传清理与家长端清除、前端源码/构建产物/日志的口令密钥扫描。

### 4.2 API 验证 `npm run verification`

写入 `docs/verification/api-verification.json`，15 项全部通过：health、login(student/parent)、subjects、quiz.math（`leaksAnswer=false`）、quiz.submit、wrongbook、review.plan、review.complete、progress、parent.overview、parent.weekly、tutor.ask.mock、rewards、data.clear。

### 4.3 前端构建 `npm run build`

```
dist/index.html                 0.40 kB
dist/assets/index-*.css         9.08 kB │ gzip: 2.55 kB
dist/assets/index-CEuuAFf4.js 195.33 kB │ gzip: 62.38 kB
✓ built
```

### 4.4 浏览器黑盒（Playwright MCP，真实运行）

在 1280px 与 375px 下完成，截图见 `docs/verification/`：

| 截图 | 验证内容 |
|---|---|
| 01-student-home-1280 | 学生登录、四科标签与教材名、知识点/快捷入口 |
| 02-quiz-results-1280 | 数学闯关提交后即时批改：得分 4/5、标准答案、逐题解析、积分 |
| 03-wrongbook-1280 | 答错题自动进入错题本（含错误次数/标准答案/解析/标记掌握） |
| 04-review-plan-1280 | 依据错题生成复习任务并可标记完成 |
| 05-rewards-badge-1280 | 积分累计达 21，解锁“初学鸭”勋章 |
| 06-ai-ask-mock-1280 | AI 问答 Mock 模式返回分步讲解，标“演示模式” |
| 07-writing-coach-1280 | 语文作文辅导返回提纲/点评/技巧 |
| 08-speaking-1280 | 英语示范音频占位；点击录音在无麦克风时给出友好提示 |
| 09-profile-archive-1280 | 学习档案：练习数/正确率/薄弱点/时间线 + 清除入口 |
| 10-parent-overview-1280 | 家长同时看到小A（有数据）与小B（0 次，隔离） |
| 11-parent-weekly-1280 | 家长周报基础视图 |
| 12–14 mobile-375 | 375px 下登录、学生首页、闯关批改结果可用 |

### 4.5 图片上传与鉴权回读（命令行实测）

```
POST /api/tutor/search-question (multipart image)  -> source=mock, imageId=media_xxx
GET  /api/media/<id> (带 Cookie)                    -> http=200 type=image/png bytes=70
GET  /api/media/<id> (无 Cookie)                    -> http=401
```

### 4.6 说明（真实观察）
- 登录前访问 `/api/auth/me` 返回 401，浏览器控制台会记录一条 401 网络错误，属预期未登录行为，前端已捕获并跳转登录页，不影响功能。
- 英语示范音频为程序生成的占位 wav；无麦克风权限环境下录音按钮给出“无法访问麦克风”提示（AC-5 要求的降级提示）。

## 4.7 独立评审阻断项修复（返工）

针对 `review.md` 的 REJECT 结论，已在工作区直接修复并复测：

- **B1**：登录页移除默认口令与账号选择回填，勾选账号只填用户名；重建 `web/dist` 后 `grep -o "student123\|parent123" web/dist/assets/*.js` 与 `grep -rn` 前端源码均无命中；新增 `security.scan` 测试自动扫描前端源码、构建产物与日志。
- **B2**：`gradeQuiz` 校验题号存在且属于请求科目、拒绝重复题号，`attempts` 的科目以服务端校验结果为准；无有效题目不发完成奖励。新增用例验证跨科/不存在/重复题号均 400 且积分不变。
- **B3**：复习任务必须提交答案，服务端用题库标准答案判分后才更新 `resolved`；未完成任务不返回答案；`review_tasks.rewarded` 保证每个任务只发一次 +3。新增用例验证未作答 400、答错不掌握、done→todo→done 不重复加分、答对后正确标记掌握。
- **M1**：真实 LLM 模式下题目图片以 base64 data URL 经多模态 `image_url` 发送（视觉模型可用；Mock 仍无视觉理解）。
- **M2**：上传增加图片魔数校验，校验失败清理已落盘文件，不再产生孤儿文件。
- **M3**：家长端新增「清除演示数据」入口，可清除两名孩子的学习数据。
- **L1/L2**：移除未使用的 `SESSION_SECRET` 配置；登录限流仅统计失败次数并淘汰过期键。

复测结果：`npm test` 17/17、`npm run verification` 15/15、`npm run build` 成功，`web/dist` 口令复扫为 0 命中。

## 5. 与设计的偏差与取舍

1. **批改解析**：为保证确定性与“以题库标准答案为准”，提交批改的解析直接使用题库 `builtin_analysis`，`source=builtin`；模型仅用于讲解类接口（ask/search/writing/reading）。符合设计“模型解析为可选增强”的取向。
2. **LLM 语音**：Demo 未接入真实语音识别/评分，仅示范音频占位 + `MediaRecorder` 录音回放，符合需求二期约定。
3. **周报口径**：等价于 `strftime('%Y-%W')` 的 ISO 周键在 JS 中计算（`YYYY-Www`），便于前后端一致。

## 6. 限制与后续

- 客观题判分；作文/阅读为辅导不判分；Mock 无视觉理解，建议拍照搜题配合文字题目演示；真实视觉模型下才使用上传图片。
- 生产部署需 HTTPS + `Secure` Cookie、正式账号体系与替换预置口令；本地 Demo 会话为随机 token，数据库仅存哈希。
- 二期：微信小程序复用 `/api`、真实语音识别与口语评分、周报导出、生产鉴权与云存储。

## 7. 运行方式

```bash
npm install
npm run seed
npm run dev          # http://localhost:3000
npm test
npm run verification
```
