import { getDb } from '../db/index.js';
import { id, nowIso } from '../db/helpers.js';
import { addPoints } from './rewardService.js';
import { ApiError } from '../utils/http.js';

function normalizeText(value) {
  return String(value ?? '')
    .normalize('NFKC')
    .replace(/\s+/g, '')
    .toLowerCase();
}

function normalizeJudge(value) {
  const v = normalizeText(value);
  if (['对', '正确', 'true', '1', '√', 'yes'].includes(v)) return 'true';
  if (['错', '错误', 'false', '0', '×', 'no'].includes(v)) return 'false';
  return v;
}

function normalizeNumeric(value) {
  const cleaned = String(value ?? '')
    .normalize('NFKC')
    .replace(/[，,]/g, '')
    .trim();
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : NaN;
}

export function isCorrect(question, studentAnswer) {
  if (studentAnswer === undefined || studentAnswer === null || String(studentAnswer).trim() === '') return false;
  switch (question.type) {
    case 'numeric': {
      const a = normalizeNumeric(studentAnswer);
      const b = normalizeNumeric(question.answer);
      return Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= 1e-6;
    }
    case 'judge':
      return normalizeJudge(studentAnswer) === normalizeJudge(question.answer);
    case 'single':
    case 'fill':
    default:
      return normalizeText(studentAnswer) === normalizeText(question.answer);
  }
}

function publicQuestion(row) {
  return {
    id: row.id,
    subjectId: row.subject_id,
    topicId: row.topic_id,
    type: row.type,
    stem: row.stem,
    options: row.options_json ? JSON.parse(row.options_json) : null,
    difficulty: row.difficulty,
  };
}

export function getQuiz(subjectId, topicId, count = 5) {
  const db = getDb();
  const subject = db.prepare('SELECT * FROM subjects WHERE id = ?').get(subjectId);
  if (!subject) throw new ApiError(400, 'INVALID_SUBJECT', '科目不存在');
  const limit = Math.min(Math.max(Number(count) || 5, 1), 20);
  let rows;
  if (topicId) {
    rows = db
      .prepare('SELECT * FROM questions WHERE subject_id = ? AND topic_id = ? ORDER BY RANDOM() LIMIT ?')
      .all(subjectId, topicId, limit);
  } else {
    rows = db
      .prepare('SELECT * FROM questions WHERE subject_id = ? ORDER BY RANDOM() LIMIT ?')
      .all(subjectId, limit);
  }
  return { subject, questions: rows.map(publicQuestion) };
}

export function gradeQuiz(studentId, subjectId, answers) {
  const db = getDb();
  const subject = db.prepare('SELECT * FROM subjects WHERE id = ?').get(subjectId);
  if (!subject) throw new ApiError(400, 'INVALID_SUBJECT', '科目不存在');
  if (!Array.isArray(answers) || answers.length === 0) {
    throw new ApiError(400, 'INVALID_ANSWERS', '请至少提交一道题的答案');
  }

  const results = [];
  let correctCount = 0;
  const now = nowIso();
  const seen = new Set();

  db.exec('BEGIN');
  try {
    for (const item of answers) {
      const questionId = String(item?.questionId ?? '');
      if (seen.has(questionId)) throw new ApiError(400, 'DUPLICATE_QUESTION', '同一题号只能提交一次');
      seen.add(questionId);
      const question = db.prepare('SELECT * FROM questions WHERE id = ?').get(questionId);
      if (!question || question.subject_id !== subjectId) {
        throw new ApiError(400, 'INVALID_QUESTION', '题号不存在或不属于当前科目');
      }
      const correct = isCorrect(question, item.answer) ? 1 : 0;
      if (correct) correctCount += 1;

      db.prepare(
        `INSERT INTO attempts (id, student_id, question_id, subject_id, topic_id, answer, correct, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(id('att'), studentId, question.id, subjectId, question.topic_id, String(item.answer ?? ''), correct, now);

      if (!correct) {
        db.prepare(
          `INSERT INTO wrong_items (student_id, question_id, wrong_count, last_wrong_at, resolved)
           VALUES (?, ?, 1, ?, 0)
           ON CONFLICT(student_id, question_id) DO UPDATE SET
             wrong_count = wrong_count + 1, last_wrong_at = excluded.last_wrong_at, resolved = 0`
        ).run(studentId, question.id, now);
      } else {
        db.prepare('UPDATE wrong_items SET resolved = 1 WHERE student_id = ? AND question_id = ?').run(studentId, question.id);
      }

      results.push({
        questionId: question.id,
        topicId: question.topic_id,
        stem: question.stem,
        type: question.type,
        studentAnswer: item.answer ?? '',
        correct: Boolean(correct),
        standardAnswer: question.answer,
        analysis: question.builtin_analysis,
        source: 'builtin',
      });
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  const pointsEarned = results.length ? correctCount * 2 + 5 : 0;
  const reward = addPoints(studentId, pointsEarned);

  return {
    results,
    score: correctCount,
    total: results.length,
    accuracy: results.length ? correctCount / results.length : 0,
    pointsEarned,
    totalPoints: reward.points,
    badgesUnlocked: reward.badgesUnlocked,
  };
}
