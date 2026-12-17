import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { config, ensureDirs } from '../config.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

let db = null;

export function getDb() {
  if (db) return db;
  ensureDirs();
  db = new DatabaseSync(config.dbFile);
  const schema = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
  db.exec(schema);
  const columns = db.prepare('PRAGMA table_info(review_tasks)').all().map((column) => column.name);
  if (!columns.includes('rewarded')) db.exec('ALTER TABLE review_tasks ADD COLUMN rewarded INTEGER NOT NULL DEFAULT 0');
  return db;
}

export function closeDb() {
  if (db) {
    db.close();
    db = null;
  }
}
