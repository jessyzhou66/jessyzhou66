import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from '../server/config.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function collectFiles(dir, extensions) {
  if (!fs.existsSync(dir)) return [];
  const result = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) result.push(...collectFiles(full, extensions));
    else if (extensions.some((ext) => entry.name.endsWith(ext))) result.push(full);
  }
  return result;
}

function forbiddenValues() {
  const values = new Set(Object.values(config.demoPasswords).map(String).filter(Boolean));
  if (config.llm.apiKey) values.add(String(config.llm.apiKey));
  values.add('student123');
  values.add('parent123');
  return [...values];
}

function assertNoSecrets(files, values, label, allowEmpty = false) {
  if (!allowEmpty) assert.ok(files.length > 0, `${label} 应有可扫描的文件（请先 npm run build）`);
  for (const file of files) {
    const text = fs.readFileSync(file, 'utf8');
    for (const value of values) {
      assert.ok(!text.includes(value), `${label} ${path.relative(root, file)} 不应包含敏感值`);
    }
    assert.ok(!/sk-[A-Za-z0-9_-]{16,}/.test(text), `${label} ${path.relative(root, file)} 不应包含 API Key`);
  }
}

test('security.scan: preset passwords and API keys must not leak into frontend source or build output', () => {
  const values = forbiddenValues();
  assertNoSecrets(collectFiles(path.join(root, 'web', 'src'), ['.js', '.jsx', '.css', '.html']), values, '前端源码');
  assertNoSecrets(collectFiles(path.join(root, 'web', 'dist'), ['.js', '.css', '.html']), values, '构建产物');
});

test('security.scan: local request logs must not contain preset passwords', () => {
  const logs = collectFiles(path.join(root, 'data'), ['.log']);
  assertNoSecrets(logs, forbiddenValues(), '本地日志', true);
});
