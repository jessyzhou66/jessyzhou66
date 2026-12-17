import { getDb } from '../db/index.js';
import { id, nowIso } from '../db/helpers.js';
import { addPoints } from './rewardService.js';
import { isCorrect } from './quizService.js';
import { ApiError } from '../utils/http.js';

export function getWrongBook(studentId, subjectId) {
  const db = getDb();
  const params = [studentId];
  let sql = `SELECT w.question_id AS questionId, w.wrong_count AS wrongCount, w.last_wrong_at AS lastWrongAt,
                    w.resolved, q.stem, q.type, q.options_json AS optionsJson, q.answer,
                    q.builtin_analysis AS analysis, q.subject_id AS subjectId, q.topic_id AS topicId,
                    t.name AS topicName, s.name AS subjectName
             FROM wrong_items w
             JOIN questions q ON q.id = w.question_id
             JOIN topics t ON t.id = q.topic_id
             JOIN subjects s ON s.id = q.subject_id
             WHERE w.student_id = ?`;
  if (subjectId) {
    sql += ' AND q.subject_id = ?';
    params.push(subjectId);
  }
  sql += ' ORDER BY w.resolved ASC, w.wrong_count DESC, w.last_wrong_at DESC';
  return db.prepare(sql).all(...params).map((r) => ({
    questionId: r.questionId,
    stem: r.stem,
    type: r.type,
    options: r.optionsJson ? JSON.parse(r.optionsJson) : null,
    answer: r.answer,
    analysis: r.analysis,
    subjectId: r.subjectId,
    subjectName: r.subjectName,
    topicId: r.topicId,
    topicName: r.topicName,
    wrongCount: r.wrongCount,
    lastWrongAt: r.lastWrongAt,
    resolved: Boolean(r.resolved),
  }));
}

export function masterWrong(studentId, questionId) {
  const db = getDb();
  const info = db
    .prepare('UPDATE wrong_items SET resolved = 1 WHERE student_id = ? AND question_id = ?')
    .run(studentId, questionId);
  if (info.changes === 0) throw new ApiError(404, 'NOT_FOUND', '错题不存在');
  return { ok: true, questionId };
}

export function getReviewPlan(studentId, subjectId) {
  const db = getDb();
  const params = [studentId];
  let sql = 'SELECT * FROM review_plans WHERE student_id = ?';
  if (subjectId) {
    sql += ' AND subject_id = ?';
    params.push(subjectId);
  }
  sql += ' ORDER BY created_at DESC';
  const plans = db.prepare(sql).all(...params);
  return plans.map((plan) => {
    const tasks = db
      .prepare(
        `SELECT rt.id, rt.question_id AS questionId, rt.status, rt.sort, rt.topic_id AS topicId,
                q.stem, q.answer, q.builtin_analysis AS analysis, t.name AS topicName
         FROM review_tasks rt
         JOIN questions q ON q.id = rt.question_id
         JOIN topics t ON t.id = rt.topic_id
         WHERE rt.plan_id = ? ORDER BY rt.sort ASC`
      )
      .all(plan.id);
    return {
      id: plan.id,
      subjectId: plan.subject_id,
      status: plan.status,
      createdAt: plan.created_at,
      tasks: tasks.map((task) =>
        task.status === 'done'
          ? task
          : { ...task, answer: undefined, analysis: undefined }
      ),
    };
  });
}

export function generateReviewPlan(studentId, subjectId) {
  const db = getDb();
  const subject = db.prepare('SELECT * FROM subjects WHERE id = ?').get(subjectId);
  if (!subject) throw new ApiError(400, 'INVALID_SUBJECT', '科目不存在');

  const wrongItems = db
    .prepare(
      `SELECT w.question_id AS questionId, q.topic_id AS topicId, w.wrong_count AS wrongCount
       FROM wrong_items w JOIN questions q ON q.id = w.question_id
       WHERE w.student_id = ? AND q.subject_id = ? AND w.resolved = 0
       ORDER BY w.wrong_count DESC, w.last_wrong_at DESC LIMIT 10`
    )
    .all(studentId, subjectId);

  let plan = db
    .prepare('SELECT * FROM review_plans WHERE student_id = ? AND subject_id = ? ORDER BY created_at DESC LIMIT 1')
    .get(studentId, subjectId);
  if (!plan) {
    const planId = id('plan');
    db.prepare('INSERT INTO review_plans (id, student_id, subject_id, status, created_at) VALUES (?, ?, ?, ?, ?)').run(
      planId,
      studentId,
      subjectId,
      'active',
      nowIso()
    );
    plan = { id: planId };
  } else {
    db.prepare('UPDATE review_plans SET status = ?, created_at = ? WHERE id = ?').run('active', nowIso(), plan.id);
    db.prepare("DELETE FROM review_tasks WHERE plan_id = ? AND status = 'todo'").run(plan.id);
  }

  const doneRows = db.prepare("SELECT question_id FROM review_tasks WHERE plan_id = ? AND status = 'done'").all(plan.id);
  const doneSet = new Set(doneRows.map((r) => r.question_id));

  let sort = doneRows.length;
  let added = 0;
  for (const item of wrongItems) {
    if (doneSet.has(item.questionId)) continue;
    db.prepare(
      'INSERT INTO review_tasks (id, plan_id, question_id, subject_id, topic_id, status, sort) VALUES (?, ?, ?, ?, ?, ?, ?)'
    ).run(id('task'), plan.id, item.questionId, subjectId, item.topicId, 'todo', sort++);
    added += 1;
  }

  return getReviewPlan(studentId, subjectId);
}

export function updateTask(studentId, taskId, status, answer) {
  const db = getDb();
  if (!['todo', 'done'].includes(status)) throw new ApiError(400, 'INVALID_STATUS', '任务状态无效');
  const task = db
    .prepare(
      `SELECT rt.* FROM review_tasks rt JOIN review_plans rp ON rp.id = rt.plan_id
       WHERE rt.id = ? AND rp.student_id = ?`
    )
    .get(taskId, studentId);
  if (!task) throw new ApiError(404, 'NOT_FOUND', '复习任务不存在');

  const question = db.prepare('SELECT * FROM questions WHERE id = ?').get(task.question_id);
  if (!question) throw new ApiError(404, 'NOT_FOUND', '复习题目不存在');

  let correct = null;
  if (status === 'done') {
    if (answer === undefined || answer === null || String(answer).trim() === '') {
      throw new ApiError(400, 'MISSING_ANSWER', '请填写复习题目的答案');
    }
    correct = isCorrect(question, answer);
  }

  const wasDone = task.status === 'done';
  db.exec('BEGIN');
  try {
    db.prepare('UPDATE review_tasks SET status = ? WHERE id = ?').run(status, taskId);
    if (status === 'done') {
      if (correct) {
        db.prepare('UPDATE wrong_items SET resolved = 1 WHERE student_id = ? AND question_id = ?').run(
          studentId,
          task.question_id
        );
      } else {
        db.prepare(
          `UPDATE wrong_items SET resolved = 0, wrong_count = wrong_count + 1, last_wrong_at = ?
           WHERE student_id = ? AND question_id = ?`
        ).run(nowIso(), studentId, task.question_id);
      }
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  let rewards = null;
  if (status === 'done' && !wasDone && !task.rewarded) {
    rewards = addPoints(studentId, 3);
    db.prepare('UPDATE review_tasks SET rewarded = 1 WHERE id = ?').run(taskId);
  }
  return { ok: true, taskId, status, correct, rewards };
}
