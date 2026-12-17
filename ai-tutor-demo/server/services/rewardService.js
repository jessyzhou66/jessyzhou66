import { getDb } from '../db/index.js';
import { nowIso } from '../db/helpers.js';

export const BADGE_THRESHOLDS = [
  { id: 'badge_beginner', name: '初学鸭', threshold: 20 },
  { id: 'badge_diligent', name: '勤学鸭', threshold: 50 },
  { id: 'badge_scholar', name: '博学鸭', threshold: 100 },
];

function ensureRow(db, studentId) {
  db.prepare('INSERT OR IGNORE INTO rewards (student_id, points, badges_json, updated_at) VALUES (?, 0, ?, ?)').run(
    studentId,
    '[]',
    nowIso()
  );
}

export function getRewards(studentId) {
  const db = getDb();
  ensureRow(db, studentId);
  const row = db.prepare('SELECT * FROM rewards WHERE student_id = ?').get(studentId);
  const unlocked = JSON.parse(row.badges_json || '[]');
  const unlockedMap = new Map(unlocked.map((b) => [b.id, b]));
  const badges = BADGE_THRESHOLDS.map((b) => ({
    id: b.id,
    name: b.name,
    threshold: b.threshold,
    unlockedAt: unlockedMap.get(b.id)?.unlockedAt || null,
    unlocked: unlockedMap.has(b.id),
    progress: Math.min(row.points, b.threshold),
  }));
  return { points: row.points, badges };
}

export function addPoints(studentId, delta) {
  const db = getDb();
  ensureRow(db, studentId);
  const row = db.prepare('SELECT * FROM rewards WHERE student_id = ?').get(studentId);
  const before = JSON.parse(row.badges_json || '[]');
  const beforeIds = new Set(before.map((b) => b.id));
  const points = row.points + delta;
  const newlyUnlocked = [];
  for (const b of BADGE_THRESHOLDS) {
    if (points >= b.threshold && !beforeIds.has(b.id)) {
      const entry = { id: b.id, name: b.name, unlockedAt: nowIso() };
      before.push(entry);
      newlyUnlocked.push({ id: b.id, name: b.name });
    }
  }
  db.prepare('UPDATE rewards SET points = ?, badges_json = ?, updated_at = ? WHERE student_id = ?').run(
    points,
    JSON.stringify(before),
    nowIso(),
    studentId
  );
  return { points, badgesUnlocked: newlyUnlocked };
}
