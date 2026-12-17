import { getDb } from '../db/index.js';

export function getSubjects() {
  const db = getDb();
  const subjects = db.prepare('SELECT * FROM subjects ORDER BY sort ASC').all();
  return subjects.map((s) => ({
    id: s.id,
    name: s.name,
    textbook: s.textbook,
    topics: db
      .prepare('SELECT id, name FROM topics WHERE subject_id = ? ORDER BY sort ASC')
      .all(s.id),
  }));
}
