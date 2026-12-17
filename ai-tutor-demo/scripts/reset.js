import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from '../server/config.js';
import { getDb, closeDb } from '../server/db/index.js';
import { runSeed } from '../server/db/seed.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dataDir = config.dataDir;

if (fs.existsSync(dataDir)) {
  fs.rmSync(dataDir, { recursive: true, force: true });
  console.log('[reset] 已删除数据目录', path.relative(root, dataDir));
}

const db = getDb();
const summary = runSeed(db);
closeDb();
console.log('[reset] 已重新初始化种子数据:', JSON.stringify(summary));
