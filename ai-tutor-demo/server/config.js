import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(__dirname, '..');

function loadEnvFile() {
  const envPath = path.join(ROOT, '.env');
  if (!fs.existsSync(envPath)) return;
  const text = fs.readFileSync(envPath, 'utf8');
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    if (process.env[key] === undefined) process.env[key] = value;
  }
}

loadEnvFile();

const DATA_DIR = path.resolve(ROOT, process.env.DATA_DIR || './data');

export const config = {
  port: Number(process.env.PORT || 3000),
  dataDir: DATA_DIR,
  uploadsDir: path.join(DATA_DIR, 'uploads'),
  dbFile: path.join(DATA_DIR, 'app.db'),
  sessionTtlMs: 7 * 24 * 60 * 60 * 1000,
  maxUploadBytes: Number(process.env.MAX_UPLOAD_MB || 5) * 1024 * 1024,
  llm: {
    baseUrl: process.env.LLM_BASE_URL || '',
    apiKey: process.env.LLM_API_KEY || '',
    model: process.env.LLM_MODEL || 'gpt-4o-mini',
    timeoutMs: Number(process.env.LLM_TIMEOUT_MS || 20000),
  },
  demoPasswords: {
    studentA: process.env.DEMO_PASSWORD_STUDENT || 'student123',
    studentB: process.env.DEMO_PASSWORD_STUDENT || 'student123',
    parent: process.env.DEMO_PASSWORD_PARENT || 'parent123',
  },
  webDist: path.join(ROOT, 'web', 'dist'),
  isLlmConfigured: Boolean(process.env.LLM_BASE_URL && process.env.LLM_API_KEY),
};

export function ensureDirs() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(config.uploadsDir, { recursive: true });
}

export function llmMode() {
  return config.isLlmConfigured ? 'llm' : 'mock';
}
