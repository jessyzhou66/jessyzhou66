import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const distIndex = path.join(root, 'web', 'dist', 'index.html');

const force = process.argv.includes('--build');
if (force || !fs.existsSync(distIndex)) {
  console.log('[dev] 构建前端资源…');
  const vite = path.join(root, 'node_modules', 'vite', 'bin', 'vite.js');
  const result = spawnSync(process.execPath, [vite, 'build', '--config', 'web/vite.config.js'], {
    cwd: root,
    stdio: 'inherit',
  });
  if (result.status !== 0) {
    console.error('[dev] 前端构建失败');
    process.exit(result.status || 1);
  }
} else {
  console.log('[dev] 使用已存在的前端构建产物（如需重建请执行 npm run build）');
}

await import('../server/index.js');
