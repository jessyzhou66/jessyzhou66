import fs from 'node:fs';
import path from 'node:path';
import { getDb } from '../db/index.js';
import { config } from '../config.js';
import { boundStudents } from './authService.js';
import { ApiError } from '../utils/http.js';

function targetStudents(user) {
  if (user.role === 'student') return [user.id];
  return boundStudents(user.id).map((s) => s.id);
}

export function clearData(user, confirm) {
  if (confirm !== 'CLEAR') throw new ApiError(400, 'CONFIRM_REQUIRED', '请输入 CLEAR 以确认清除');
  const db = getDb();
  const studentIds = targetStudents(user);
  if (studentIds.length === 0) return { cleared: { attempts: 0, wrongItems: 0, conversations: 0, media: 0 } };

  const placeholders = studentIds.map(() => '?').join(',');
  const counts = {};

  const mediaRows = db.prepare(`SELECT filename FROM media WHERE student_id IN (${placeholders})`).all(...studentIds);

  db.exec('BEGIN');
  try {
    counts.attempts = db.prepare(`DELETE FROM attempts WHERE student_id IN (${placeholders})`).run(...studentIds).changes;
    counts.wrongItems = db.prepare(`DELETE FROM wrong_items WHERE student_id IN (${placeholders})`).run(...studentIds).changes;
    counts.reviewTasks = db
      .prepare(
        `DELETE FROM review_tasks WHERE plan_id IN (SELECT id FROM review_plans WHERE student_id IN (${placeholders}))`
      )
      .run(...studentIds).changes;
    counts.reviewPlans = db.prepare(`DELETE FROM review_plans WHERE student_id IN (${placeholders})`).run(...studentIds).changes;
    counts.messages = db
      .prepare(`DELETE FROM messages WHERE conversation_id IN (SELECT id FROM conversations WHERE student_id IN (${placeholders}))`)
      .run(...studentIds).changes;
    counts.conversations = db
      .prepare(`DELETE FROM conversations WHERE student_id IN (${placeholders})`)
      .run(...studentIds).changes;
    counts.media = db.prepare(`DELETE FROM media WHERE student_id IN (${placeholders})`).run(...studentIds).changes;
    for (const sid of studentIds) {
      db.prepare("UPDATE rewards SET points = 0, badges_json = '[]', updated_at = ? WHERE student_id = ?").run(
        new Date().toISOString(),
        sid
      );
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  let filesDeleted = 0;
  for (const row of mediaRows) {
    const filePath = path.join(config.uploadsDir, row.filename);
    try {
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
        filesDeleted += 1;
      }
    } catch {
      /* ignore file deletion errors */
    }
  }

  return { cleared: { ...counts, filesDeleted }, students: studentIds };
}
