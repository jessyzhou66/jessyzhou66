import { getDb } from '../db/index.js';
import { getRewards } from './rewardService.js';
import { boundStudents } from './authService.js';

function isoWeekKey(dateInput) {
  const d = new Date(dateInput);
  const date = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const dayNum = (date.getUTCDay() + 6) % 7; // Monday=0
  date.setUTCDate(date.getUTCDate() - dayNum + 3); // Thursday
  const firstThursday = new Date(Date.UTC(date.getUTCFullYear(), 0, 4));
  const firstDayNum = (firstThursday.getUTCDay() + 6) % 7;
  firstThursday.setUTCDate(firstThursday.getUTCDate() - firstDayNum + 3);
  const week = 1 + Math.round((date - firstThursday) / (7 * 24 * 3600 * 1000));
  return `${date.getUTCFullYear()}-W${String(week).padStart(2, '0')}`;
}

function weakTopics(db, studentId, subjectId) {
  const params = [studentId];
  let sql = `SELECT t.id AS topicId, t.name AS topicName,
                    COUNT(*) AS attempts, SUM(a.correct) AS correct
             FROM attempts a JOIN topics t ON t.id = a.topic_id
             WHERE a.student_id = ?`;
  if (subjectId) {
    sql += ' AND a.subject_id = ?';
    params.push(subjectId);
  }
  sql += ' GROUP BY a.topic_id HAVING attempts >= 2';
  const rows = db.prepare(sql).all(...params);
  return rows
    .map((r) => ({ topicId: r.topicId, topicName: r.topicName, attempts: r.attempts, accuracy: r.correct / r.attempts }))
    .filter((r) => r.accuracy < 0.7)
    .sort((a, b) => a.accuracy - b.accuracy)
    .slice(0, 3);
}

export function getProgress(studentId, subjectId) {
  const db = getDb();
  const params = [studentId];
  let where = 'WHERE a.student_id = ?';
  if (subjectId) {
    where += ' AND a.subject_id = ?';
    params.push(subjectId);
  }
  const agg = db
    .prepare(`SELECT COUNT(*) AS practiceCount, COALESCE(SUM(a.correct), 0) AS correctCount FROM attempts a ${where}`)
    .get(...params);

  const timelineRows = db
    .prepare(
      `SELECT a.id, a.correct, a.created_at AS createdAt, a.subject_id AS subjectId,
              s.name AS subjectName, t.name AS topicName, q.stem
       FROM attempts a
       JOIN subjects s ON s.id = a.subject_id
       JOIN topics t ON t.id = a.topic_id
       JOIN questions q ON q.id = a.question_id
       ${where.replace('a.', 'a.')}
       ORDER BY a.created_at DESC LIMIT 20`
    )
    .all(...params);

  return {
    practiceCount: agg.practiceCount,
    correctCount: agg.correctCount,
    accuracy: agg.practiceCount ? agg.correctCount / agg.practiceCount : 0,
    weakTopics: weakTopics(db, studentId, subjectId),
    timeline: timelineRows.map((r) => ({
      id: r.id,
      subjectId: r.subjectId,
      subjectName: r.subjectName,
      topicName: r.topicName,
      stem: r.stem,
      correct: Boolean(r.correct),
      createdAt: r.createdAt,
    })),
  };
}

export function parentOverview(parentId) {
  const db = getDb();
  const students = boundStudents(parentId);
  return students.map((s) => {
    const progress = getProgress(s.id, null);
    const rewards = getRewards(s.id);
    return {
      student: { id: s.id, name: s.name },
      practiceCount: progress.practiceCount,
      accuracy: progress.accuracy,
      weakTopics: progress.weakTopics,
      points: rewards.points,
      badges: rewards.badges.filter((b) => b.unlocked).map((b) => b.name),
    };
  });
}

export function weeklyReport(parentId, weekParam) {
  const db = getDb();
  const students = boundStudents(parentId);
  const targetWeek = weekParam || isoWeekKey(new Date().toISOString());
  return students.map((s) => {
    const attempts = db
      .prepare(
        `SELECT a.correct, a.created_at AS createdAt, a.subject_id AS subjectId, s.name AS subjectName
         FROM attempts a JOIN subjects s ON s.id = a.subject_id WHERE a.student_id = ?`
      )
      .all(s.id)
      .filter((a) => isoWeekKey(a.createdAt) === targetWeek);
    const total = attempts.length;
    const correct = attempts.reduce((n, a) => n + a.correct, 0);
    const bySubject = {};
    for (const a of attempts) {
      bySubject[a.subjectName] = bySubject[a.subjectName] || { count: 0, correct: 0 };
      bySubject[a.subjectName].count += 1;
      bySubject[a.subjectName].correct += a.correct;
    }
    return {
      student: { id: s.id, name: s.name },
      week: targetWeek,
      practiceCount: total,
      accuracy: total ? correct / total : 0,
      subjectBreakdown: Object.entries(bySubject).map(([name, v]) => ({
        subjectName: name,
        practiceCount: v.count,
        accuracy: v.correct / v.count,
      })),
      weakTopics: weakTopics(db, s.id, null),
    };
  });
}

export { isoWeekKey };
