# 独立评审报告（复核轮）：深圳六年级 AI 家教平台（Web Demo）

- 工作项：issue-1796827132477482384（本地）
- 评审角色：独立评审（后端服务、数据与 API）
- 评审对象：当前工作区源码 + `web/dist` 构建产物 + `README.md` / `implementation.md` + 测试/验证证据
- 评审方式：不沿用上一轮结论，对**当前真实产物**重跑构建、测试、验证，并在**全新临时数据库 + supertest** 上对上一轮 B1~B3/M1~M3 攻击路径独立复现；同时核查旧库迁移路径
- 评审结论：**PASS（通过）** —— 上一轮全部阻断/高危项均已真实修复并可复现验证，未发现新的阻断问题。

---

## 1. 本轮真实执行记录

| 操作 | 真实结果 |
|---|---|
| `node -v` | v22.23.5（满足 `engines >=22.5`） |
| `npm test`（含 `pretest` 构建） | **17 passed / 0 failed**，含 `security.scan` 2 项 |
| `npm run build` | 成功，产出 `index-CEuuAFf4.js` 195.33 kB / `index-DI0U6eVA.css` 9.08 kB |
| `npm run verification` | **15 项通过 / 0 失败**，写入 `docs/verification/api-verification.json` |
| `grep -rq "student123\|parent123" web/dist` | 无命中（构建产物无明文口令） |
| `grep -rq "sk-[A-Za-z0-9_-]{16,}" web/dist` | 无命中（无 API Key 形态串） |
| `grep -rn "student123\|parent123" web/src` | 无命中；仅 `server/config.js:44-46`（服务端 seed 用途，符合约定） |
| 独立临时库攻击复现（下述 §2） | 全部按安全预期被拒绝/一次性计分 |
| 旧库迁移复现（拷贝 `data/` 后 `getDb()`） | `review_tasks` 自动补齐 `rewarded` 列，历史库可用 |

---

## 2. 上一轮阻断/高危项逐项复核（均已修复）

### B1【已修复】明文口令不再进入前端源码/产物
- `web/src/pages/Login.jsx:14` 口令初始值为空串，账号选择不再回填口令；`grep` 前端源码与 `web/dist` 均 0 命中。
- 口令仅存在于 `server/config.js`（可被 `.env` 覆盖）与 `README.md`/`.env.example`，属既定演示约定。
- 新增 `test/security.scan.test.js`：扫描 `web/src`、`web/dist`、`data/*.log`，断言不含 `demoPasswords` 值、`student123/parent123`、`sk-…` 形态；`dist` 为空时强制失败（需先构建）。`npm test` 中该用例真实通过。

### B2【已修复】批改校验题号归属 + 无有效题不发分
- `server/services/quizService.js:91-98`：题号去重、必须存在且 `subject_id === 请求科目`，否则 400 `INVALID_QUESTION`/`DUPLICATE_QUESTION`；`attempts.subject_id/topic_id` 以服务端校验结果写入。
- `:136` 无有效结果不计完成奖励（实际因答案数组非空且全部校验通过，`results.length` 必 >0）。
- 独立复现（临时库，`u_student_a`）：
  ```
  英语题以 subjectId=math 提交 -> 400 INVALID_QUESTION，积分 0→0
  不存在题号提交            -> 400 INVALID_QUESTION
  同一题号重复提交          -> 400 DUPLICATE_QUESTION
  ```

### B3【已修复】复习改为服务端判分 + 一次性积分
- `server/services/reviewService.js:148-153`：`status==='done'` 必须提交答案，服务端 `isCorrect` 判分；`:159-170` 答对才 `resolved=1`，答错回置未掌握。
- `:179-182` 仅首次 `done` 且 `!task.rewarded` 发 +3，并置 `rewarded=1`；`getReviewPlan` 对 `todo` 任务剥离 `answer/analysis`。
- 独立复现：
  ```
  未作答 done                -> 400 MISSING_ANSWER
  done(错) -> todo -> done(对) -> rewards=null，积分增量 0；wrong_items.resolved=1
  todo 任务不暴露 answer      -> true
  ```
- 旧库迁移：`server/db/index.js` 在 `getDb()` 中检测 `review_tasks.rewarded` 缺失则 `ALTER TABLE ADD COLUMN`，已用历史 `data/app.db` 副本复现补齐，避免旧库上“缺列 500/重复计分”。

### M1【已修复】真实 LLM 模式传递题目图片
- `server/services/tutorService.js:39-43,79` 生成 `imageDataUrl`；`server/llm/provider/openai.js:62-68` 以多模态 `image_url` 附带 base64。Mock 仍无视觉理解，已在 `implementation.md` 如实披露。

### M2【已修复】上传魔数校验 + 失败清理
- `server/routes/tutor.js:25-42`：PNG/JPEG/WEBP 魔数校验，`withUploadCleanup` 在异常时删除已落盘文件。
- 独立复现（临时库 uploads 计数）：
  ```
  文本冒充 image/png 上传 -> 400 INVALID_FILE_TYPE，文件数 0→0
  合法 PNG + 非法科目     -> 400 INVALID_SUBJECT，文件数 0→0（无孤儿文件）
  ```

### M3【已修复】家长端清除入口
- `web/src/pages/ParentApp.jsx:26-53` 新增「清除演示数据」，二次确认后调用 `api.clearData()`；独立复现家长 `POST /api/data/clear` 返回两名学生 ID，符合 AC-8。

### L1 / L2【已修复】
- L1：全仓已无 `SESSION_SECRET/sessionSecret` 引用，`README.md:95`/`.env.example` 同步移除误导性描述。
- L2：`server/routes/auth.js:10-29` 限流仅经 `registerLoginFailure` 在失败时计数，并在 Map 过大时淘汰过期键；成功登录不再被误伤。

---

## 3. 复核中的正向确认

- 鉴权与隔离：`requireRole` 守卫各接口；家长接口经 `parent_bindings` 聚合两孩子；媒体回读实测 无 Cookie→401、他生→403、已绑定家长→200。
- 凭证安全：`scrypt`+随机盐、`timingSafeEqual`；会话仅存 SHA-256，登出删除、过期清理；请求日志仅 method/path/status/耗时/role，无口令。
- 题库答案不下发：`GET /api/quiz` 剥离 `answer/builtin_analysis`；`todo` 复习任务不下发答案。
- 数据清除：仅删本角色可见学习数据，保留账号/题库，并删除对应上传文件。
- 周报 ISO 周键边界实测正确：`2026-01-01→2026-W01`、`2024-12-30→2025-W01`、`2027-01-01→2026-W53`、`2023-01-01→2022-W52` 等均符合 ISO 8601。

---

## 4. 验收标准核对（AC-1 ~ AC-9）

| AC | 结论 | 依据 |
|---|---|---|
| AC-1 账号/隔离/家长 | 通过 | 三角色登录、A/B 隔离、家长只读 403 均有测试与独立复现 |
| AC-2 四科切换 | 通过 | 四科教材名精确匹配，知识点齐全 |
| AC-3 学习闭环 | 通过 | 取题→判分→错题→复习→服务端判分→标记掌握闭环可跑通 |
| AC-4 拍照搜题 | 通过（Demo） | 上传/魔数校验/鉴权回读可用；真实模式图片 base64 传入 |
| AC-5 作文/阅读/跟读 | 通过（Demo） | 结构化返回；跟读为占位音频+浏览器录音 |
| AC-6 错题/复习/激励 | 通过 | 积分一次性、勋章阈值正确，无刷分路径（独立复现） |
| AC-7 Mock/异常 | 通过 | 无 Key 全 Mock；LLM 异常降级 `fallback` 带中文提示 |
| AC-8 数据与合规 | 通过 | 口令/密钥不落前端与产物、家长授权提示、双端清除、`security.scan` 守护 |
| AC-9 本地运行 | 通过 | `npm test` 17/17、`npm run verification` 15/15、`npm run build` 成功 |

---

## 5. 非阻断的改进建议（P3，可选，不影响放行）

1. **复习答错会累加 `wrong_count`**（`reviewService.js:166-169`）：`done(错)→todo→done(错)` 每次答错都会 `wrong_count+1`。积分已一次性、`resolved` 正确，但错题“错误次数”可被反复抬高影响薄弱点排序。建议改错路径仅回置 `resolved=0`，或对“同任务重复答错”去重计数。
2. **手动“标记掌握”无答题校验**（`reviewService.js:41-48`）：属既定“手动掌握”功能，学生可将任意错题直接置为已掌握。可接受，建议在 UI/文案上明示为“手动标记”。
3. **`progressService.js:56` 的 `where.replace('a.','a.')` 为空操作**：结果正确（时间线查询已用别名 `a`），但属冗余表达式，可清理以免误导。

以上均为低优先级代码整洁/数据口径建议，不构成阻断。

---

## 6. 结论

**PASS（通过）。** 本轮基于当前源码与重新构建的 `web/dist` 独立复测：上一轮 B1/B2/B3 三项阻断/高危问题及 M1/M2/M3/L1/L2 均已真实修复并可复现验证；`npm test` 17/17、`npm run verification` 15/15、`npm run build` 成功；未发现新的阻断或高危问题。剩余仅 §5 的 P3 改进建议，不影响本次 Demo 验收放行。
