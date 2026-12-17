# 测试验证报告：深圳六年级 AI 家教平台（Web Demo）

- 工作项：issue-1796827132477482384（本地）
- 节点/角色：测试验证（后端服务、数据与 API）
- 测试对象：当前工作区源码 + `web/dist` 构建产物 + 真实浏览器黑盒
- 测试环境：Linux / Node.js **v22.23.5**（满足 `engines >=22.5`）/ 内置 `node:sqlite` / 无 LLM 密钥（Mock）
- 数据库：自动化用例使用全新临时目录；浏览器 E2E 使用全新临时 `DATA_DIR`；未改动既有 `data/app.db` 演示数据
- 结论：**PASS** —— AC-1~AC-9 均通过；`npm test` 17/17、`npm run verification` 15/15、`npm run build` 成功、独立对抗脚本 24/24、1280/375 浏览器主流程通过。本轮发现并修复 2 个缺陷（见 §2），修复后全部复测通过。

---

## 1. 真实执行命令与结果

| # | 命令 | 退出码 | 真实结果 |
|---|---|---|---|
| 1 | `node -v` | 0 | `v22.23.5` |
| 2 | `npm test`（`pretest` 先执行 `npm run build`） | 0 | **17 passed / 0 failed**（含 `security.scan` 2 项） |
| 3 | `npm run build` | 0 | 成功；最终产物 `index-CMDo-hwB.js` 195.53 kB、`index-DI0U6eVA.css` 9.08 kB |
| 4 | `npm run verification` | 0 | **15 项通过 / 0 失败**，写入 `docs/verification/api-verification.json` |
| 5 | 独立对抗脚本（临时库 + supertest，见 §4） | 0 | **24/24 passed / 0 failed** |
| 6 | 坏 LLM 配置降级探针（独立端口 + 独立 DATA_DIR） | 0 | `/api/health` 为 `llm=llm`；`/api/tutor/ask` 返回 `source=fallback` + 中文提示；响应不含测试密钥 |
| 7 | 凭证/密钥扫描（`web/src`、`web/dist`、`data/app.db`） | 0 | 无 `student123`/`parent123`、无 `sk-…` 形态；`data/app.db` 明文口令命中 0 |
| 8 | 浏览器 E2E（Playwright/Chromium，1280×900 与 375×812） | — | 登录、四科、闭环、家长、清除、Mock/异常提示全部通过（见 §5） |

> 说明：`npm test` 自带 `pretest` 构建；上表构建证据取修复后的最终一次构建。

---

## 2. 本轮发现并修复的问题

### 2.1 【已修复】未作答判断题在批改页被显示为“你的答案：错”
- `web/src/pages/StudentApp.jsx` 的 `formatAnswer(type, answer)` 对 `judge` 类型只判断 `answer === 'true'`，空答案会落入 `'错'` 分支；外层 `|| '（未作答）'` 因返回值为真而失效。
- 复现：375px 下学生 B 全部不作答提交判断题，结果为“❌ 答错 / 你的答案：错 / 标准答案：错”，与事实（未作答）不符。
- 修复：空值统一返回“（未作答）”；判断题同时归一化 `true/对/正确/1/√/yes` 与 `false/错/错误/0/×/no`。
- 复测：同一场景显示“你的答案：（未作答）”；实际作答“对”时显示“你的答案：对”，5/5 判分正常。

### 2.2 【已修复】家长授权提示只在学生工作台渲染，家长首次进入不展示
- 原 `ConsentDialog` 仅在 `StudentApp` 内渲染；若同一浏览器首次以家长身份登录，则看不到 AC-8 要求的授权/最小化说明。
- 修复：将 `ConsentDialog` 提升到 `web/src/App.jsx` 根节点（所有路由，包括登录页均生效），并从 `StudentApp` 移除重复渲染。
- 复测：清空 `localStorage` 后首次打开 `/login` 即弹出“家长授权与隐私说明”，家长/学生均可见；接受后不再重复打扰。

变更文件（仅两处前端，无接口契约变更）：

```
web/src/App.jsx              # 根节点渲染 ConsentDialog
web/src/pages/StudentApp.jsx # 修复 formatAnswer；移除组件内 ConsentDialog
```

修复后重新执行 `npm test`（17/17）、`npm run verification`（15/15）、`npm run build` 与浏览器复测，全部通过。

---

## 3. 验收标准核对（AC-1 ~ AC-9）

| AC | 结论 | 主要证据 |
|---|---|---|
| AC-1 账号/隔离/家长只读 | 通过 | 3 账号登录成功、错口令 401；A/B 的 `progress/wrong-book/rewards` 隔离；家长 overview/weekly 均返回 2 孩子，学生端接口一律 403；会话过期/登出失效 |
| AC-2 四科切换 | 通过 | 4 科教材名精确匹配（人教版 / 北师大版 / 上海教育出版社 / 深圳六年级上册通用），每科 3 知识点；1280/375 科目标签可切换 |
| AC-3 学习闭环 | 通过 | 四科取题→提交→对错/标准答案/解析→错题入本→生成复习→服务端判分→掌握；取题响应不含 `answer/builtin_analysis`；空提交/跨科/重复/不存在题号被 400 拒绝且不发分 |
| AC-4 拍照搜题 | 通过 | multipart 上传合法 PNG 成功并返回 `imageId`；媒体回读：匿名 401、他生 403、已绑定家长/本人 200；文本辅助题目可用 |
| AC-5 作文/阅读/跟读 | 通过 | 作文返回提纲/点评/技巧，阅读返回思路与逐题参考；英语示范音频 `readyState=4`、时长 1.5s；无麦克风权限时有中文提示 |
| AC-6 错题/复习/激励 | 通过 | 错题本按科目展示标准答案/解析/次数；复习 todo 不泄露答案，`done` 无答案 400；答对 resolved=1；同一任务奖励只发一次；20/50/100 分勋章各只解锁一次 |
| AC-7 Mock/异常 | 通过 | 无 Key 全量 Mock；坏 LLM 地址 → `source=fallback` + “AI 服务暂不可用，已切换演示模式。”；健康检查不泄露密钥 |
| AC-8 数据与合规 | 通过 | 首次进入（含家长首次）展示授权；`confirm=CLEAR` 才清除；学生仅清自己、家长清两孩，账号/题库保留、上传文件同步删除；前端源码/产物/日志无预置口令与密钥 |
| AC-9 本地运行 | 通过 | 单进程启动 API+SPA；1280 与 375 均完成登录、四科、闯关批改、错题/复习、家长查看等主流程 |

---

## 4. 独立对抗验证（临时库 + supertest，24/24）

覆盖项（全部真实断言通过）：

1. 种子数据：3 用户 / 4 科 / 12 知识点 / 72 题。
2. 健康检查为 Mock 且不泄露密钥。
3. 3 预置账号登录、错口令 401、错误响应口令回显检查。
4. 匿名访问全部受保护接口均为 401。
5. 家长访问学生端（subjects/progress/rewards/quiz/错题/复习/tutor 等）均为 403。
6. 四科教材名与知识点数量。
7. 四科取题永不返回 `answer`/`builtin_analysis`。
8. 空答案、跨科题号、重复题号、不存在题号：400 且不增加积分。
9. 判分：大小写归一、数值 1e-6 容差、判断题“对=true”、填空题去空白。
10. 答对 +2/题、完成一轮 +5；非法提交不加分。
11. Mock 下 ask/search/writing/reading/speaking 全部返回；空问题 400。
12. 图片上传与媒体鉴权（匿名 401 / 他生 403 / 家长与本人 200 / 不存在 404）。
13. 文本伪装图片、伪 PNG 魔数、非法科目：400 且无孤儿文件。
14. 超限 6MB 上传：413 `FILE_TOO_LARGE` 且无孤儿文件。
15. 错题本 + 复习：todo 无答案、未作答 400、答错不改 resolved、答对 resolved=1。
16. 复习奖励一次性（重复 done 不再加分）。
17. 勋章阈值 20/50/100 精确解锁且不重复。
18. A/B 学习档案、错题、积分隔离。
19. 家长 overview/weekly 聚合两名孩子；ISO 周键边界（`2026-01-01→2026-W01`、`2024-12-30→2025-W01`、`2027-01-01→2026-W53`、`2023-01-01→2022-W52`、`2021-01-01→2020-W53`）。
20. 清除需 `CLEAR`；学生清自己不动 B；家长清两人；账号/题库保留；媒体文件删除。
21. 登出后 `me` 401。
22. 过期会话被拒绝并删除。
23. 未知 API 返回 404 JSON。
24. 连续失败登录触发 429。

> 观察项（非阻断）：复习任务答错后仍被记为 `done`，该题的未掌握状态保留在错题本，但再次“生成/刷新计划”不会把它重新生成为 `todo`（`OBSERVE ... = false`）。见 §7。

---

## 5. 浏览器端到端（真实 Chromium）

### 5.1 1280×900（PC）

| 场景 | 结果 | 截图 |
|---|---|---|
| 学生 A 登录 + 首次授权弹窗 | 通过（授权文案/最小化说明可见，接受后进入） | — |
| 语文 AI 问答 | Mock 返回分步讲解，标“演示模式” | — |
| 语文作文辅导 / 阅读辅导 | 提纲+点评+技巧；思路+逐题参考 | — |
| 数学闯关（4/5） | 即时得分、逐题对错、标准答案、解析、+13 积分 | `.agentflow/browser/e2e-02-quiz-result-1280.png` |
| 错题本 | 答错题自动收录，显示“错 1 次”、标准答案 B | `.agentflow/browser/e2e-03-wrongbook-1280.png` |
| 复习计划 | 生成任务→提交答案→“答对了，已标记为掌握”→标准答案 | `.agentflow/browser/e2e-04-review-done-1280.png` |
| 积分勋章 | 31 分，“初学鸭”已解锁，另两枚显示进度 | `.agentflow/browser/e2e-05-rewards-unlocked-1280.png` |
| 英语跟读 | 示范音频可加载；无麦克风时“无法访问麦克风，请检查浏览器权限设置。” | `.agentflow/browser/e2e-06-speaking-1280.png` |
| 家长概况 | 小A 10 次/90%/31 分/初学鸭；小B 0 次（隔离） | `.agentflow/browser/e2e-07-parent-overview-1280.png` |
| 家长周报 | `2026-W51`，两孩子分别 10 题/90% 与 0 题 | `.agentflow/browser/e2e-08-parent-weekly-1280.png` |
| 家长清除演示数据 | 二次确认后两孩子练习/正确率归零，账号仍可登录 | — |

### 5.2 375×812（H5）

| 场景 | 结果 | 截图 |
|---|---|---|
| 首次进入登录页 | 授权弹窗在登录页即展示（§2.2 修复后） | `.agentflow/browser/e2e-10-consent-login-375.png` |
| 学生 B 首页 | 四科标签、知识点、快捷入口完整可用 | `.agentflow/browser/e2e-09-student-home-375.png` |
| 闯关批改 | 0/5 与 5/5 均正常；判断题未作答显示“（未作答）”（§2.1 修复后） | `.agentflow/browser/e2e-11-quiz-result-375.png` |

浏览器控制台：登录前仅有 1 条预期的 `/api/auth/me` 401（未登录探测），登录后无错误；未出现白屏。

---

## 6. 安全与合规核查

- 预置口令只存在于 `server/config.js`（seed 用途，可被 `.env` 覆盖）与 README/.env.example；`web/src`、`web/dist` 均 0 命中。
- `data/app.db` 中口令为 scrypt+salt 哈希，明文串命中 0；会话表仅存 token 的 SHA-256。
- 上传：MIME 白名单 + 魔数 + 5MB 限制 + 随机文件名 + 非公开目录；失败请求清理已落盘文件。
- 鉴权：全部受保护路由按会话/角色守卫；媒体回读按本人/绑定家长校验。
- 请求日志仅 method/path/status/耗时/role，不含 body、Cookie、图片内容。
- 清除：学生仅本人、家长仅已绑定孩子；同步删除媒体文件，保留账号/题库。

---

## 7. 未验证范围 / 已知限制（不含阻断项）

**未覆盖（Demo 范围/环境限制）：**
- 真实 LLM 成功路径未验证（无有效密钥/外网）；已验证 Mock 与“坏配置/超时 → fallback”降级。
- 真实麦克风录音成功路径未验证（无麦克风权限）；已验证占位音频加载与权限失败提示。
- 视觉仅做 1280/375 实际渲染与截图核对，未做像素级/多浏览器兼容性比对。
- 微信小程序、注册/找回、支付、跨设备同步、周报导出、真实语音识别/评分均为二期，不在本次范围。

**非阻断改进项（不影响 AC 放行）：**
1. 复习任务对单选题未下发/渲染选项（todo 也不含解析），学生需借助错题本中的标准答案/解析作答；流程可完成，但体验一般。建议后续在复习任务中返回选项（不返回答案）。
2. 复习“答错”仍记为 `done` 并消耗该任务一次性 +3 分；错题保持未掌握，但刷新计划不会重新生成该 todo（本次观察为 `false`）。与设计“保留 done”一致，但削弱了错题复习重试体验。
3. 已完成复习任务的标准答案对判断题显示原始 `true/false`（未转“对/错”）。
4. “标记已掌握”为手动操作，无答题校验（既定功能）。
5. 复习答错会累加 `wrong_count`；`progressService.js` 存在无害的空操作 `where.replace('a.','a.')`。

---

## 8. 复现方式

```bash
npm install
npm run seed
npm run dev            # http://localhost:3000
npm test               # 构建 + 17 项契约/验收/安全扫描
npm run verification   # 15 项真实 API 验证
npm run reset          # 需要时重置本地演示数据
```

演示账号（口令见 README）：

| 角色 | 账号 | 口令 |
|---|---|---|
| 学生 A | `student_a` | `student123` |
| 学生 B | `student_b` | `student123` |
| 家长 | `parent` | `parent123` |

---

## 9. 证据索引

- 自动化：`docs/verification/api-verification.json`（15/15，`generatedAt=2026-12-14T20:28:35.385Z`）
- 浏览器截图：`.agentflow/browser/e2e-02…e2e-11*.png`（上表逐项对应）
- 独立对抗脚本：`.agentflow/tmp/opencode-generic-backend-delivery-test/opencode/independent-check.mjs`（临时库，24/24）
- 构建产物：`web/dist/assets/index-CMDo-hwB.js`、`web/dist/assets/index-DI0U6eVA.css`
- 上游记录：`review.md`、`implementation.md`、`design.md`、`requirement.md`
