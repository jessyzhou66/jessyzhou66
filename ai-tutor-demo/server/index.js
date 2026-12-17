import { createApp } from './app.js';
import { config, ensureDirs, llmMode } from './config.js';
import { getDb } from './db/index.js';
import { runSeed } from './db/seed.js';

ensureDirs();
const db = getDb();
const userCount = db.prepare('SELECT COUNT(*) AS n FROM users').get().n;
if (userCount === 0) {
  console.log('[startup] 检测到空数据库，自动执行种子数据初始化…');
  runSeed(db);
}

const app = createApp();
app.listen(config.port, () => {
  console.log('==============================================');
  console.log(' 深圳六年级 AI 家教平台 Demo 已启动');
  console.log(` 地址: http://localhost:${config.port}`);
  console.log(` 大模型模式: ${llmMode() === 'llm' ? '真实 LLM' : 'Mock 演示模式'}`);
  console.log(' 演示账号见 README.md');
  console.log('==============================================');
});
