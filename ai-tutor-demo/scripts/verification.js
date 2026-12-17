import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tutor-verification-'));
process.env.DATA_DIR = tmpDir;
process.env.NODE_ENV = 'test';
process.env.LLM_BASE_URL = '';
process.env.LLM_API_KEY = '';

const supertest = (await import('supertest')).default;
const { createApp } = await import('../server/app.js');
const { getDb, closeDb } = await import('../server/db/index.js');
const { runSeed } = await import('../server/db/seed.js');

runSeed(getDb());
const app = createApp();
const agentA = supertest.agent(app);
const agentParent = supertest.agent(app);
const out = {};

async function record(name, fn) {
  try {
    const value = await fn();
    out[name] = { ok: true, value };
  } catch (err) {
    out[name] = { ok: false, error: err.message };
  }
}

await record('health', async () => (await supertest(app).get('/api/health')).body.data);
await record('login.studentA', async () => {
  const r = await agentA.post('/api/auth/login').send({ username: 'student_a', password: 'student123' });
  return { status: r.status, user: r.body.data?.user };
});
await record('login.parent', async () => {
  const r = await agentParent.post('/api/auth/login').send({ username: 'parent', password: 'parent123' });
  return { status: r.status, user: r.body.data?.user };
});
await record('subjects', async () => {
  const r = await agentA.get('/api/subjects');
  return r.body.data.subjects.map((s) => ({ id: s.id, name: s.name, textbook: s.textbook, topics: s.topics.length }));
});

let quizQuestions = [];
await record('quiz.math', async () => {
  const r = await agentA.get('/api/quiz?subjectId=math&count=5');
  quizQuestions = r.body.data.questions;
  const leaksAnswer = JSON.stringify(r.body).includes('"answer"');
  return { status: r.status, count: quizQuestions.length, leaksAnswer };
});

await record('quiz.submit', async () => {
  const db = getDb();
  const answers = quizQuestions.map((q, i) => ({
    questionId: q.id,
    answer: i === 0 ? db.prepare('SELECT answer FROM questions WHERE id = ?').get(q.id).answer : '',
  }));
  const r = await agentA.post('/api/quiz/submit').send({ subjectId: 'math', answers });
  return {
    status: r.status,
    score: r.body.data?.score,
    total: r.body.data?.total,
    pointsEarned: r.body.data?.pointsEarned,
    sample: r.body.data?.results?.[0],
  };
});

await record('wrongbook.math', async () => {
  const r = await agentA.get('/api/wrong-book?subjectId=math');
  return { status: r.status, count: r.body.data?.items?.length };
});

await record('review.plan', async () => {
  const r = await agentA.post('/api/review-plan').send({ subjectId: 'math' });
  const plan = r.body.data?.plans?.[0];
  return { status: r.status, tasks: plan?.tasks?.length };
});

await record('review.complete', async () => {
  const db = getDb();
  const planRes = await agentA.post('/api/review-plan').send({ subjectId: 'math' });
  const task = planRes.body.data?.plans?.[0]?.tasks?.find((t) => t.status === 'todo');
  if (!task) return { status: planRes.status, skipped: true };
  const answer = db.prepare('SELECT answer FROM questions WHERE id = ?').get(task.questionId).answer;
  const done = await agentA.patch(`/api/review-plan/tasks/${task.id}`).send({ status: 'done', answer });
  return { status: done.status, correct: done.body.data?.correct };
});

await record('progress.studentA', async () => {
  const r = await agentA.get('/api/progress');
  return {
    status: r.status,
    practiceCount: r.body.data?.practiceCount,
    accuracy: r.body.data?.accuracy,
    weakTopics: r.body.data?.weakTopics,
  };
});

await record('parent.overview', async () => {
  const r = await agentParent.get('/api/parent/overview');
  return { status: r.status, students: r.body.data?.students };
});

await record('parent.weekly', async () => {
  const r = await agentParent.get('/api/parent/weekly-report');
  return { status: r.status, students: r.body.data?.students };
});

await record('tutor.ask.mock', async () => {
  const r = await agentA.post('/api/tutor/ask').send({ subjectId: 'math', question: '分数加法怎么算？' });
  return { status: r.status, source: r.body.data?.source, steps: r.body.data?.steps?.length };
});

await record('rewards', async () => {
  const r = await agentA.get('/api/rewards');
  return { status: r.status, points: r.body.data?.points, badges: r.body.data?.badges?.map((b) => ({ name: b.name, unlocked: b.unlocked })) };
});

await record('data.clear', async () => {
  const r = await agentA.post('/api/data/clear').send({ confirm: 'CLEAR' });
  const progress = await agentA.get('/api/progress');
  return { status: r.status, practiceCountAfter: progress.body.data?.practiceCount };
});

out.generatedAt = new Date().toISOString();
const dest = path.join(root, 'docs', 'verification', 'api-verification.json');
fs.mkdirSync(path.dirname(dest), { recursive: true });
fs.writeFileSync(dest, JSON.stringify(out, null, 2));

const failed = Object.entries(out).filter(([, v]) => v && v.ok === false);
console.log(`[verification] 已写入 ${path.relative(root, dest)}`);
console.log(`[verification] 通过 ${Object.values(out).filter((v) => v?.ok).length} 项，失败 ${failed.length} 项`);
if (failed.length) {
  for (const [k, v] of failed) console.error(` - ${k}: ${v.error}`);
}

closeDb();
fs.rmSync(tmpDir, { recursive: true, force: true });
process.exit(failed.length ? 1 : 0);
