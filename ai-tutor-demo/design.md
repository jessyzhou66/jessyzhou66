# 系统设计：深圳六年级 AI 家教平台（Web Demo）

- 工作项：issue-1796827132477482384（本地）
- 领域：后端服务、数据与 API
- 上游输入：`requirement.md`（clarify v1.0，sha256 d41057e1…d9929）
- 节点：方案设计（Design）
- 状态：已定稿，待开发实现
- 仓库：未绑定 → 在任务工作区新建项目，交付源码 + 本设计 + 验证报告

---

## 1. 设计目标与约束回顾

### 1.1 目标
用最小可行架构跑通需求第 8 节 AC-1~AC-9：3 个预置账号、四科切换、`提问/题图 → AI 讲解 → 闯关 → 即时批改+解析 → 错题本/复习计划 → 学习档案/家长周报 → 积分勋章`，无模型 Key 时 Mock 全量可演示，单机一条命令启动，PC/H5 响应式。

### 1.2 硬约束（来自需求）
- 纯本地运行、数据仅本地、支持一键清除；儿童信息最小化 + 家长授权提示。
- 密码/密钥不得进入前端产物与日志；接口按会话与角色鉴权。
- 批改以题库标准答案为准，模型只生成解析；LLM 失败必须降级 Mock 且有可见提示。
- 真实录音/口语评分、小程序、注册/找回、支付、生产鉴权均为二期。

### 1.3 设计取舍原则
1. **演示可靠性 > 技术完备性**：LLM、录音、上传全部"可选增强 + 降级可用"。
2. **少依赖**：数据库用 Node 内置 `node:sqlite`（本机 Node 22.23 已验证可用），运行时依赖仅 `express` + `multer` + `cookie-parser`；不引入 ORM/UI 组件库。
3. **前后端同仓分层**：SPA 静态资源与 `/api` 由同一 Express 进程提供，一条命令启动，二期小程序直接复用 `/api`。
4. **服务端权威**：出题答案、批改、积分、错题判定全部在服务端完成，前端只渲染，杜绝"改前端改分数"。

---

## 2. 技术选型（已定）

| 层 | 选型 | 理由 / 备注 |
|---|---|---|
| 运行时 | Node.js ≥ 22.5（本机 22.23.5） | 内置 `node:sqlite`、`fetch`、`AbortSignal.timeout`，减少依赖 |
| 后端 | Express 5 | 轻量、中间件生态成熟；仅 REST/JSON |
| 数据库 | SQLite（`node:sqlite` 的 `DatabaseSync`，WAL 模式） | 单文件、零安装；`--experimental-sqlite` 在 22.23 已无需 flag，仅有 ExperimentalWarning |
| 上传 | multer（内存/磁盘），限 5MB、仅 jpg/png/webp | 存 `data/uploads/`，经鉴权接口回读 |
| 前端 | React 18 + Vite 5 + 原生 CSS（CSS 变量 + 媒体查询） | 无 UI 库，375–1440px 手写响应式；SVG 卡通形象零资源依赖 |
| 会话 | 服务端 `sessions` 表 + HttpOnly/SameSite=Lax Cookie（7 天） | 刷新不丢登录态；Cookie 不含角色声明，角色每次服务端查 |
| 密码 | `node:crypto.scrypt` + 随机盐，`timingSafeEqual` 校验 | 不存明文；种子口令仅出现在 README，不进前端包 |
| LLM | 统一网关 + OpenAI 兼容 `/chat/completions`；默认 Mock | 配置 `LLM_BASE_URL/LLM_API_KEY/LLM_MODEL`；超时 20s；失败降级 |
| 测试 | `node:test` + `supertest`（后端契约/验收脚本）；前端以 Playwright MCP 手工黑盒 | 只报告真实结果 |
| 语音 | 浏览器 `MediaRecorder` + `Web Speech API`（可选） | 特性检测；不可用时明确提示，不影响其他功能 |

> 备选（仅当目标机器 `node:sqlite` 不可用）：`better-sqlite3`（有预编译包）。数据访问已收敛在 `server/db/*` 内，替换成本低。

---

## 3. 总体架构

```
┌─────────────────────────── 浏览器 (PC/H5 SPA) ───────────────────────────┐
│ Login / StudentWorkbench / Subject / Ask / Search / Quiz / WrongBook      │
│ ReviewPlan / Profile / Rewards / ParentDashboard / Consent                │
└───────────────────────────────┬──────────────────────────────────────────┘
                                │ HTTPS 本地 /api (JSON + multipart) / Cookie
┌───────────────────────────────▼──────────────────────────────────────────┐
│ Express 应用 (server/)                                                     │
│  middlewares: session → roleGuard → errorHandler → requestLog(脱敏)        │
│  routes: auth · subjects · tutor · quiz · wrongbook · review · progress    │
│          · parent · rewards · media · data                                │
│  services: authService · quizService(判分) · progressService ·             │
│            rewardService · reviewService · tutorService                    │
│  llm: gateway.js  ──► provider/openai.js | provider/mock.js (自动降级)     │
│  db: schema.sql · migrate/seed · repositories(按表)                        │
└───────────────┬───────────────────────────────┬──────────────────────────┘
        data/app.db (SQLite WAL)         data/uploads/*.jpg|png|webp
```

请求链路：`Cookie → sessions 查 userId/role → 路由校验角色与资源归属（studentId/parentId）→ service → repository → SQLite`。写操作返回统一信封；LLM 相关响应带 `source: llm|mock|fallback`。

### 3.1 目录结构（新建项目）

```
/workspace
├── package.json            # scripts: dev/start/seed/test/reset
├── .env.example            # LLM_*、SESSION_SECRET、PORT、DEMO_*（无真实密钥）
├── README.md               # 启动步骤 + 3 个演示账号口令 + 配置说明
├── design.md               # 本文件
├── server/
│   ├── index.js  app.js    # 启动与 app 组装（app 可被测试直接挂载）
│   ├── config.js           # env 读取、默认值、启动自检（缺 Key→mock）
│   ├── db/{schema.sql,index.js,seed.js,repositories/*.js}
│   ├── middlewares/{session.js,roleGuard.js,errorHandler.js}
│   ├── llm/{gateway.js,provider/openai.js,provider/mock.js,prompts.js}
│   ├── services/*.js
│   └── routes/*.js
├── web/                    # Vite + React SPA，构建产物 web/dist 由 Express 托管
│   └── src/{pages,components,api,state,styles}
├── data/                   # app.db、uploads/（gitignore）
├── test/                   # api.acceptance.test.js 等，映射 AC-1~AC-8
└── docs/verification/      # 真实验证记录（命令输出/用例结果）
```

---

## 4. 数据模型（SQLite）

最小但覆盖闭环；所有学习数据用 `student_id` 归属，家长仅聚合读。

```sql
users(id TEXT PK, username TEXT UNIQUE, display_name TEXT, role TEXT CHECK(role IN('student','parent')),
      password_hash TEXT, password_salt TEXT, created_at TEXT)
parent_bindings(parent_id TEXT, student_id TEXT, PRIMARY KEY(parent_id, student_id))
sessions(id TEXT PK, user_id TEXT, created_at TEXT, expires_at TEXT)          -- 仅存 token 哈希
subjects(id TEXT PK, name TEXT, textbook TEXT, sort INTEGER)
topics(id TEXT PK, subject_id TEXT, name TEXT, sort INTEGER)
questions(id TEXT PK, subject_id TEXT, topic_id TEXT, type TEXT CHECK(type IN('single','judge','fill','numeric')),
          stem TEXT, options_json TEXT, answer TEXT, builtin_analysis TEXT, difficulty INTEGER)
attempts(id TEXT PK, student_id TEXT, question_id TEXT, subject_id TEXT, topic_id TEXT,
         answer TEXT, correct INTEGER, created_at TEXT)                        -- 只追加
wrong_items(student_id TEXT, question_id TEXT, wrong_count INTEGER, last_wrong_at TEXT,
            resolved INTEGER DEFAULT 0, PRIMARY KEY(student_id, question_id))
review_plans(id TEXT PK, student_id TEXT, subject_id TEXT, status TEXT, created_at TEXT)
review_tasks(id TEXT PK, plan_id TEXT, question_id TEXT, subject_id TEXT,
             topic_id TEXT, status TEXT CHECK(status IN('todo','done')), sort INTEGER)
conversations(id TEXT PK, student_id TEXT, subject_id TEXT, kind TEXT,  -- ask/search/writing/reading
              created_at TEXT)
messages(id TEXT PK, conversation_id TEXT, role TEXT, content TEXT, image_id TEXT, source TEXT, created_at TEXT)
media(id TEXT PK, student_id TEXT, filename TEXT, mime TEXT, bytes INTEGER, created_at TEXT)
rewards(student_id TEXT PK, points INTEGER DEFAULT 0, badges_json TEXT DEFAULT '[]', updated_at TEXT)
```

要点：
- **正确率/薄弱点不落表**，由 `attempts` 实时聚合（Demo 数据量小，避免一致性 bug）。
- `wrong_items.resolved` 支持"复习答对后标记已掌握"，仍保留历史。
- `sessions` 存 token 的 SHA-256，泄露库文件不等于泄露会话。
- 周报按 `strftime('%Y-%W', created_at)` 分组，与"自然周"一致。

### 4.1 种子数据（`npm run seed`，幂等 upsert）
- 账号：`student_a`、`student_b`、`parent`（名：小A/小B/家长；口令写入 README，服务端仅存 scrypt 哈希），绑定 parent→a,b。
- 科目：语文·人教版 / 数学·北师大版 / 英语·深圳2026新版（上海教育出版社）/ 科学·深圳六年级上册通用。
- 知识点：每科 3 个（共 12），如数学"分数混合运算/圆的周长/比的化简"；英语"一般现在时/比较级/日常对话"。
- 题库：每科 ≥18 题（每知识点 ≥6），共 **≥72 题**，全部客观题型（single/judge/fill/numeric），每题含标准答案与内置解析；确保 AC-3 四科各能完整闭环且必然可制造错题。
- 每科至少 1 题配示范音频元数据（英语跟读页静态占位音频，放 `web/public/audio/`）。

> 判分只接受客观题，规避主观题评分不可靠；作文/阅读走辅导接口（不判分），符合需求 FR-9/FR-10 的定位。

---

## 5. API 契约（冻结 v1）

统一响应信封：
```json
{ "code": 0, "data": {...}, "error": null }
{ "code": "LLM_UNAVAILABLE", "data": null, "error": { "message": "AI 服务暂不可用，已切换演示模式", "retryable": true } }
```
HTTP 状态码语义：200 成功；400 参数错误；401 未登录/会话过期；403 角色或归属不允许；404 资源不存在；413 文件过大；429 简单限流（登录 10 次/分）；500 未预期；503 LLM 超时且无降级（实际会自动降级，仅当 Mock 也异常）。

| 方法 | 路径 | 角色 | 关键入参 → 出参 |
|---|---|---|---|
| POST | `/api/auth/login` | 公开 | `{username,password}` → `{user:{id,role,name}, students?}`，Set-Cookie |
| POST | `/api/auth/logout` | 已登录 | → `{ok:true}`，清 Cookie |
| GET | `/api/auth/me` | 已登录 | → 当前用户（刷新恢复） |
| GET | `/api/subjects` | 学生 | → `[{id,name,textbook,topics:[{id,name}]}]` |
| POST | `/api/tutor/ask` | 学生 | `multipart{subjectId,topicId?,question,image?}` → `{reply,steps[],source,conversationId}` |
| POST | `/api/tutor/search-question` | 学生 | `multipart{subjectId,questionText?,image}` → 同 ask（`kind=search`） |
| POST | `/api/tutor/writing` | 学生 | `{subjectId:'chinese',prompt,outline?}` → `{outline,comments,tips,source}` |
| POST | `/api/tutor/reading` | 学生 | `{subjectId:'chinese',passage,questions[]}` → `{answers[],approach,source}` |
| POST | `/api/tutor/speaking` | 学生 | `{subjectId:'english',sentence}` → `{demoAudioUrl,source}`（音频为占位资源） |
| GET | `/api/quiz` | 学生 | `?subjectId=&topicId=&count=5` → `{questions:[{id,type,stem,options}]}`（**不含 answer**） |
| POST | `/api/quiz/submit` | 学生 | `{subjectId,answers:[{questionId,answer}]}` → `{results:[{questionId,correct,answer标准答案,analysis,source}],score,pointsEarned,badgesUnlocked}` |
| GET | `/api/wrong-book` | 学生 | `?subjectId=` → `[{question,answer,analysis,wrongCount,resolved}]` |
| POST | `/api/wrong-book/:questionId/master` | 学生 | → 标记已掌握 |
| GET | `/api/review-plan` | 学生 | `?subjectId=` → 计划+任务 |
| POST | `/api/review-plan` | 学生 | `{subjectId}` → 依据错题/薄弱点生成（幂等替换 todo） |
| PATCH | `/api/review-plan/tasks/:id` | 学生 | `{status:'done'}` → 更新，且计入积分 |
| GET | `/api/progress` | 学生 | `?subjectId=` → `{practiceCount,accuracy,weakTopics[],timeline[]}` |
| GET | `/api/parent/overview` | 家长 | → `[{student:{id,name},practiceCount,accuracy,weakTopics[],points,badges}]` |
| GET | `/api/parent/weekly-report` | 家长 | `?week=YYYY-Www`（默认本周）→ 两孩子按周汇总 |
| GET | `/api/rewards` | 学生 | → `{points,badges:[{id,name,unlockedAt,progress}]}` |
| GET | `/api/media/:id` | 本人/家长(只读) | → 图片字节流（鉴权后返回，非公开静态目录） |
| POST | `/api/data/clear` | 学生/家长 | `{confirm:'CLEAR'}` → 清除本角色可见的 Demo 学习数据（学生清自己；家长清两孩子），保留账号/题库 |
| GET | `/api/health` | 公开 | → `{ok,db,llm:mode}`（不含任何密钥） |

契约约束（面向二期小程序复用）：
- 字段命名、信封、错误码稳定；新增字段向后兼容，不做破坏性改名。
- 所有学习类接口不接受客户端传入的 `studentId`（学生侧），由会话推导，杜绝越权；家长接口只接受 `week` 等查询参数。
- 图片只接受 multipart；`image` 字段 ≤5MB，超限 413 并给出中文提示。

---

## 6. 核心流程设计

### 6.1 登录与会话
`login` → 校验 scrypt 哈希（恒定时间比较）→ 生成 32 字节随机 token → 存 `sessions(token_hash, user_id, expires_at)` → `Set-Cookie: sid=<token>; HttpOnly; SameSite=Lax; Max-Age=7d`（本地 HTTP 不加 Secure，README 说明生产需 HTTPS+Secure）。`GET /api/auth/me` 供刷新恢复；`requireRole('student'|'parent')` 中间件守卫。

### 6.2 AI 问答 / 拍照搜题
1. `tutorService.ask` 校验科目/知识点归属、图片尺寸类型；落 `media` + `conversations`。
2. 组装 prompt：系统提示（六年级、深圳教材、分步讲解、不泄露密钥）+ 上下文（科目/教材/知识点/题目/学生年级），图片有配置视觉模型时以 base64 data URL 传入；Mock 下图片仅记录"已收到题图"，文案提示"演示模式：请补充文字题目以获得更准确讲解"。
3. `llmGateway.generate()`：`AbortSignal.timeout(20000)`，成功 `source=llm`；未配 Key 直接 `mock`；异常/超时 `fallback`（仍返回结构化 Mock 讲解 + 降级提示）。结果写 `messages`，返回前端。
4. 前端渲染讲解 card，标注来源（"AI 生成"/"演示模式"），失败可见但页面不白屏。

### 6.3 闯关 → 批改 → 错题闭环
1. `GET /api/quiz` 按科目/知识点随机取 5 题（种子固定难度顺序，`ORDER BY RANDOM()` 限 Demo），**剥离答案**。
2. `POST /api/quiz/submit`：`quizService.grade` 逐题判分（single/judge 精确匹配；fill 去空白/全半角/大小写归一；numeric 解析数值，容差 1e-6 或按题配置），标准答案与内置解析回传；模型解析为**可选增强**（批量一次调用，失败则用 `builtin_analysis`，`source=mock/fallback`）。
3. 逐题写 `attempts`；错误 upsert `wrong_items`（count+1, resolved=0）。全部在一个事务内完成。
4. `rewardService` 结算：答对 +2/题、完成一轮 +5、完成复习任务 +3；阈值勋章（如 20/50/100 分 → 初学鸭/勤学鸭/博学鸭），计算后返回新增徽章。
5. 前端展示逐题对错、标准答案、解析、得分与积分动画；提供"去错题本/复习计划"入口。

### 6.4 错题本 / 复习计划
- 错题本按科目查 `wrong_items JOIN questions`，展示题干、标准答案、解析、错误次数、是否已掌握。
- 生成复习计划：取该科未掌握错题（按错误次数倒序，上限 10）生成 todo 任务；已有计划则替换 todo、保留 done。
- 标记完成 + 附"是否正确"可选字段：答对可将对应错题 `resolved=1`，形成"复习—掌握"闭环并加分。

### 6.5 学习档案 / 家长端
- `progressService`：`practiceCount=COUNT(attempts)`，`accuracy=SUM(correct)/COUNT`；薄弱点=按知识点聚合 `accuracy<0.7 且 attempts>=2`，按准确率升序取前 3；`timeline` 取最近 20 条 attempt 摘要。
- 家长概览：先查 `parent_bindings` 得学生集合，再对每个学生聚合（N=2，直接两查，避免复杂 SQL）；返回只读数据，无写入端点。
- 周报：`strftime('%Y-%W')` 聚合练习数/正确率/学科分布/薄弱点；`week` 参数越界回退本周。

### 6.6 数据清除与合规
- 首次进入：前端 `localStorage.consent_v1` 标记，未确认先弹"家长授权 + 儿童信息最小化说明"（不阻断演示，可确认后进入；文案说明仅本地保存、可随时清除）。
- `POST /api/data/clear`：需 `{confirm:'CLEAR'}`，删除 `attempts/wrong_items/review_*/conversations/messages/media/rewards`（按权限范围），同步删除 `data/uploads/` 对应文件；保留 `users/subjects/topics/questions`；返回清理条数。
- 日志：`requestLog` 仅记录 method/path/status/耗时/角色，**不记录** body、Cookie、Authorization、图片内容；错误栈只进服务端 stderr（脱敏），不回传客户端内部细节。

---

## 7. 接口影响分析

- **无存量系统**：未绑定仓库，本项目为新建，接口影响为"新增契约"，不存在兼容/迁移问题。
- **对上游需求的覆盖**：第 5.2 节建议接口 100% 落地，并补充 `auth/me`、`media`、`tutor/speaking`、`health`、`wrong-book/master`，均为闭环必需或可观测性所需。
- **对二期的预留**：`/api` 为纯 JSON + Cookie 会话，小程序可用同一后端（仅需替换会话为 token 头或小程序登录换票）；`source` 字段与错误码固定，便于前端多端一致表现。
- **与前端契约的唯一权威**：后端返回即契约，前端不复制题库答案；`quiz` 响应永不含 `answer` 字段（自动化测试断言）。
- **配置面**：新增环境变量 `PORT、SESSION_SECRET、LLM_BASE_URL、LLM_API_KEY、LLM_MODEL、LLM_TIMEOUT_MS、DATA_DIR、MAX_UPLOAD_MB、DEMO_PASSWORD_*`；全部有默认值/可缺省，`.env.example` 不含真实值。

---

## 8. 安全与合规设计

| 项 | 做法 |
|---|---|
| 密码 | scrypt+salt 存库；常量时间比较；不在响应/日志/前端出现；种子口令只在 README |
| 会话 | 随机 32B token，库存哈希，HttpOnly+SameSite=Lax，7 天过期，登出即删 |
| 越权 | `requireRole` + 资源归属校验（学生只能用自己 `student_id`；家长只读绑定学生） |
| 密钥 | 仅服务端 env 读取，任何响应/前端/日志不出现；`/api/health` 只返回 `llm.mode` |
| 上传 | 白名单 MIME + 扩展名 + 5MB 上限；随机文件名；不进公开静态目录；经 `/api/media/:id` 鉴权回读 |
| 注入 | 全部 SQL 使用 prepared statement 参数绑定 |
| 日志 | 结构化最小字段，body/cookie/文件内容不进日志 |
| 儿童合规 | 仅 username/显示名/学习记录；无手机号/住址/人脸；首次授权提示；一键清除 |
| 限流 | 登录与 LLM 接口简单内存限流，防止演示环境被刷 |

---

## 9. 前端设计要点（最小实现）

- 路由（react-router）：`/login`、`/student`（含科目标签与子入口 ask/search/quiz/wrongbook/review/profile/rewards）、`/parent`（overview/weekly）；未登录重定向，角色不符回各自首页。
- 状态：轻量 Context（当前用户 + 当前科目），数据以页面级 `fetch` 获取，不引状态库。
- 组件：`CompanionDuck`（内联 SVG，答题/加载/庆祝三态轻动效）、`SubjectTabs`、`ChatCard`、`QuizQuestion`、`ResultList`、`WrongItemCard`、`BadgeGrid`、`WeeklyReport`、`ConsentDialog`、`EmptyState/ErrorState`。
- 语音：`SpeechSynthesis`（AI 朗读讲解）+ `SpeechRecognition`（语音提问，Chrome 可用）+ `MediaRecorder`（跟读录音/回放）；逐项特性检测，不可用显示"当前浏览器不支持，可用文字提问"提示。
- 响应式：CSS 变量 + 断点 640/1024；375px 下单列 + 底部主操作，1440px 下双栏（左侧导航/右侧内容）；触摸目标 ≥44px。
- 无障碍与文案：中文界面、错误用可理解话术、加载骨架屏、LLM 来源角标。

---

## 10. 实施计划（本周 5 个工作日）

| 里程碑 | 内容 | 出口条件 |
|---|---|---|
| D1 骨架 | 项目初始化、config、schema+seed、登录/会话/角色、健康检查 | `npm run seed && npm run dev`，3 账号 curl 登录成功（AC-1 账号部分） |
| D2 辅导 | subjects、LLM 网关(openai/mock/fallback)、上传与 media、ask/search/writing/reading/speaking | 无 Key 时 5 个辅导接口均返回结构化内容并标 `source=mock`（AC-4/AC-5 后端） |
| D3 练习闭环 | quiz 取题(脱敏)、submit 判分事务、错题本、复习计划 | 四科各跑一轮：取题→提交→错题入本→生成计划→标记完成（AC-3/AC-6 后端） |
| D4 档案与家长 | progress 聚合、parent overview/weekly、rewards 结算、data clear | 两学生档案隔离断言通过；家长只读；清除后归零（AC-1/AC-7/AC-8 后端） |
| D5 前端与验收 | 全部页面、响应式、语音/占位、空/错/加载态、README、验收脚本与浏览器验证 | `npm test` 全绿 + 浏览器黑盒四科闭环截图，证据入 `docs/verification/`（AC-9） |

依赖顺序：D1 → D2/D3 可并行（共用 D1 模型）→ D4（依赖 D3 attempts）→ D5。若时间紧张，优先级：核心闭环 > 家长周报 > 激励动效 > 语音增强。

---

## 11. 风险与应对

| # | 风险 | 影响 | 应对 |
|---|---|---|---|
| R1 | 未配 Key 或 Key 无效/超时 | AI 功能不可用、演示失败 | 网关默认 Mock；20s 超时；异常降级并标 `fallback` + 提示；启动自检打印当前模式（不打印 Key） |
| R2 | Mock 无视觉理解，拍照搜题效果弱 | AC-4 体验不足 | 允许手输题目辅助；Mock 基于文字+科目生成分步讲解；UI 明示"演示模式" |
| R3 | `node:sqlite` 为实验特性，API 可能变动 | 启动失败 | 锁定 Node ≥22.5 并在 README 声明；数据访问集中在 repository，可切 `better-sqlite3` |
| R4 | 浏览器录音/语音识别兼容性与权限 | AC-5 部分不可演 | 全面特性检测 + 明确提示；示范音频为静态占位可播；录音回放作为增强 |
| R5 | 客观题判分误判（全半角、单位、空白） | 误判为错、体验差 | 归一化判分 + 数值容差 + 单测覆盖；错题可"申诉"式重看解析（Demo 不做人工复核） |
| R6 | 家长越权/学生互相读写 | 违反 AC-1 | 会话推导 studentId、禁止客户端传 id；家长路由只读；自动化越权断言 |
| R7 | 密钥/密码泄露到前端或日志 | 违反 AC-8 | 密钥仅服务端；构建产物不含 env；日志白名单字段；测试扫描 `web/dist` 与日志 |
| R8 | 模型输出不稳定/超长 | 页面布局崩 | 限制 max_tokens 与前端卡片滚动；结构化字段（steps 数组）而非纯文本堆砌 |
| R9 | 需求范围蔓延（小程序/真实评分） | 本周无法交付 | 明确 Out of Scope；仅预留契约，不实现 |
| R10 | 单机端口/数据目录冲突 | 启动失败 | `PORT`/`DATA_DIR` 可配，缺省 3000 与 `./data`；启动前确保目录存在 |

---

## 12. 验证计划（对应 AC，仅报告真实结果）

### 12.1 命令
```bash
npm install
npm run seed                 # 幂等；生成账号/科目/知识点/题库
npm run dev                  # 单命令启动（API + SPA），默认 http://localhost:3000
npm test                     # node:test + supertest 契约与验收用例
npm run verification         # 依次调起关键 API，输出真实 JSON 到 docs/verification/
```

### 12.2 自动化用例（`test/`，每例断言可复现）
| 用例 | 断言点 | 对应 AC |
|---|---|---|
| auth.login ×3 | 三角色登录 200，角色正确，Cookie 设置，错误口令 401 且不泄露 | AC-1 |
| isolation | A 提交练习后 B 的 `progress` 练习数不变；A 无法读 B（不存在传参入口，直接构造越权请求返回 403/无数据） | AC-1 |
| parent.readonly | 家长 GET overview 返回 2 学生；家长调用 quiz/submit、review PATCH 返回 403 | AC-1/FR-15 |
| subjects | 4 科与教材名完全匹配需求文案 | AC-2 |
| loop ×4 | 每科：quiz 无 answer 字段 → submit 得到对错/标准答案/解析 → 错题入 wrong-book → 生成 review-plan → 标记 done | AC-3/AC-6 |
| tutor.mock | 未配 Key：ask/search/writing/reading/speaking 均 200，`source=mock`，含 steps/结构化字段 | AC-4/AC-5/AC-7 |
| tutor.fallback | 配置坏 BaseURL → 200（降级 mock/fallback）+提示；或明确 5xx 且前端可读错误码 | AC-7 |
| rewards | 连续答题积分递增；跨阈值勋章解锁并出现在 `/api/rewards` | AC-6 |
| data.clear | clear 后两学生 practiceCount=0、wrongbook 空、积分归零；账号与题库仍在 | AC-8 |
| security.scan | `web/dist` 与日志不含 `LLM_API_KEY` 值、不含密码明文；quiz 响应无 `answer` | AC-8 |

### 12.3 浏览器黑盒（使用本运行自带 Chromium / Playwright MCP）
1. 375px 与 1280px 两宽度：登录 → 选四科 → 每科完成"提问/题图 → 讲解 → 练习 → 批改"（AC-2/AC-3/AC-9）。
2. 拍照搜题上传图片 → 讲解；语文作文/阅读辅导；英语跟读录音回放（AC-4/AC-5）。
3. 错题本、复习计划生成与完成、积分与勋章（AC-6）。
4. 家长账号查看两人概况与周报；尝试写入入口不存在（AC-1/FR-14）。
5. 首次进入授权提示；执行清除数据后数据归零（AC-8）。
6. 截图与关键 JSON 存 `docs/verification/`（真实运行产物，不伪造）。

### 12.4 通过标准
`npm test` 全绿 + `npm run verification` 产物齐全 + 上述黑盒步骤全部可见完成；任一 LLM 异常场景均页面可读提示、不白屏。若存在未达成项，如实记录到验收报告并标注范围/限制。

---

## 13. 待确认项处理（来自需求第 7 节）
1. 技术栈：按推荐取 **Node + SQLite**（已在本机验证可用），前端 React/Vite。
2. 演示账号：登录页列 **用户名**（便于演示），**口令写 README**（不违反"密码不进前端"）。
3. 家长周报：本期仅页面视图，导出功能留二期。
4. 题库规模：4 科 × 3 知识点 × ≥6 题 ≈ ≥72 题，满足四科闭环演示。

---

## 14. 交付物与后续
- 本节点：`design.md`（本文）。
- 下游实现：按第 3/4 章目录与第 5 章契约开发；按第 10 章计划推进；按第 12 章验收并产出 `docs/verification/` 证据与最终验收报告。
- 二期：微信小程序复用 `/api`、真实语音识别与口语评分、周报导出、生产鉴权与云存储（均不在本期）。
