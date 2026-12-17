import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tutor-acceptance-'));
process.env.DATA_DIR = tmpDir;
process.env.NODE_ENV = 'test';
process.env.LLM_BASE_URL = '';
process.env.LLM_API_KEY = '';

let app;
let request;
let getDb;
let agentA;
let agentB;
let agentParent;

async function login(agent, username, password) {
  const res = await agent.post('/api/auth/login').send({ username, password });
  assert.equal(res.status, 200, `login ${username} should succeed`);
  assert.equal(res.body.code, 0);
  return res.body.data.user;
}

async function getCorrectAnswer(qid) {
  const row = getDb().prepare('SELECT answer FROM questions WHERE id = ?').get(qid);
  return row.answer;
}

before(async () => {
  const supertest = (await import('supertest')).default;
  request = supertest;
  const { createApp } = await import('../server/app.js');
  const dbMod = await import('../server/db/index.js');
  getDb = dbMod.getDb;
  const { runSeed } = await import('../server/db/seed.js');
  runSeed(getDb());
  app = createApp();
  agentA = request.agent(app);
  agentB = request.agent(app);
  agentParent = request.agent(app);
});

after(() => {
  try {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  } catch {
    /* ignore */
  }
});

test('health returns ok and mock llm mode without secrets', async () => {
  const res = await request(app).get('/api/health');
  assert.equal(res.status, 200);
  assert.equal(res.body.data.ok, true);
  assert.equal(res.body.data.db, 'ok');
  assert.equal(res.body.data.llm, 'mock');
  const text = JSON.stringify(res.body);
  assert.ok(!text.toLowerCase().includes('apikey'));
  assert.ok(!text.toLowerCase().includes('api_key'));
});

test('AC-1: three preset accounts can log in and role is correct', async () => {
  const a = await login(agentA, 'student_a', 'student123');
  assert.equal(a.role, 'student');
  const b = await login(agentB, 'student_b', 'student123');
  assert.equal(b.role, 'student');
  const p = await login(agentParent, 'parent', 'parent123');
  assert.equal(p.role, 'parent');
  assert.equal(p.students.length, 2);

  const bad = await request(app).post('/api/auth/login').send({ username: 'student_a', password: 'wrong' });
  assert.equal(bad.status, 401);
  assert.ok(!JSON.stringify(bad.body).includes('student123'));

  const me = await agentA.get('/api/auth/me');
  assert.equal(me.status, 200);
  assert.equal(me.body.data.user.username, 'student_a');
});

test('AC-2: four subjects with correct textbooks and topics', async () => {
  const res = await agentA.get('/api/subjects');
  assert.equal(res.status, 200);
  const subjects = res.body.data.subjects;
  assert.equal(subjects.length, 4);
  const byId = Object.fromEntries(subjects.map((s) => [s.id, s]));
  assert.equal(byId.chinese.textbook, '人教版');
  assert.equal(byId.math.textbook, '北师大版');
  assert.match(byId.english.textbook, /上海教育出版社/);
  assert.match(byId.science.textbook, /深圳六年级上册通用/);
  for (const s of subjects) assert.ok(s.topics.length >= 3, `${s.id} has topics`);
});

test('AC-3/AC-6: four subjects full loop (quiz -> grade -> wrongbook -> review)', async () => {
  for (const subjectId of ['chinese', 'math', 'english', 'science']) {
    const quizRes = await agentA.get(`/api/quiz?subjectId=${subjectId}&count=5`);
    assert.equal(quizRes.status, 200);
    const { questions } = quizRes.body.data;
    assert.ok(questions.length > 0, `${subjectId} has questions`);
    const quizText = JSON.stringify(quizRes.body);
    assert.ok(!quizText.includes('"answer"'), 'quiz response must not expose answers');
    assert.ok(!quizText.includes('builtin_analysis'), 'quiz response must not expose analysis');

    const answers = [];
    for (let i = 0; i < questions.length; i += 1) {
      answers.push({ questionId: questions[i].id, answer: '' });
    }
    const submitRes = await agentA.post('/api/quiz/submit').send({ subjectId, answers });
    assert.equal(submitRes.status, 200);
    const data = submitRes.body.data;
    assert.equal(data.score, 0);
    assert.equal(data.results.length, questions.length);
    for (const r of data.results) {
      assert.ok(r.standardAnswer, 'has standard answer');
      assert.ok(r.analysis, 'has analysis');
      assert.equal(r.correct, false);
    }

    const wrongRes = await agentA.get(`/api/wrong-book?subjectId=${subjectId}`);
    assert.equal(wrongRes.status, 200);
    assert.ok(wrongRes.body.data.items.length >= 1, `${subjectId} wrongbook filled`);

    const planRes = await agentA.post('/api/review-plan').send({ subjectId });
    assert.equal(planRes.status, 200);
    const plan = planRes.body.data.plans[0];
    assert.ok(plan.tasks.length >= 1, `${subjectId} review tasks generated`);
    const todo = plan.tasks.find((t) => t.status === 'todo');
    const doneRes = await agentA
      .patch(`/api/review-plan/tasks/${todo.id}`)
      .send({ status: 'done', answer: await getCorrectAnswer(todo.questionId) });
    assert.equal(doneRes.status, 200);
    assert.equal(doneRes.body.data.ok, true);
    assert.equal(doneRes.body.data.correct, true);
  }
});

test('AC-3: correct answers are graded correct using standard answers', async () => {
  const quizRes = await agentA.get('/api/quiz?subjectId=math&count=5');
  const { questions } = quizRes.body.data;
  const answers = [];
  for (const q of questions) {
    answers.push({ questionId: q.id, answer: await getCorrectAnswer(q.id) });
  }
  const res = await agentA.post('/api/quiz/submit').send({ subjectId: 'math', answers });
  assert.equal(res.status, 200);
  assert.equal(res.body.data.score, questions.length);
  assert.ok(res.body.data.results.every((r) => r.correct === true));
});

test('AC-1: student A data is isolated from student B', async () => {
  const aProgress = await agentA.get('/api/progress');
  assert.equal(aProgress.status, 200);
  assert.ok(aProgress.body.data.practiceCount > 0, 'A has practice records');

  const bProgress = await agentB.get('/api/progress');
  assert.equal(bProgress.status, 200);
  assert.equal(bProgress.body.data.practiceCount, 0, 'B has no records from A');
  const bWrong = await agentB.get('/api/wrong-book');
  assert.equal(bWrong.body.data.items.length, 0);
});

test('AC-1/FR-15: parent is read-only and sees both students', async () => {
  const ov = await agentParent.get('/api/parent/overview');
  assert.equal(ov.status, 200);
  assert.equal(ov.body.data.students.length, 2);

  const weekly = await agentParent.get('/api/parent/weekly-report');
  assert.equal(weekly.status, 200);
  assert.equal(weekly.body.data.students.length, 2);

  const forbiddenQuiz = await agentParent.post('/api/quiz/submit').send({ subjectId: 'math', answers: [] });
  assert.equal(forbiddenQuiz.status, 403);
  const forbiddenProgress = await agentParent.get('/api/progress');
  assert.equal(forbiddenProgress.status, 403);
});

test('AC-4/AC-5/AC-7: tutor endpoints work in mock mode', async () => {
  const ask = await agentA.post('/api/tutor/ask').send({ subjectId: 'math', question: '分数加法怎么算？' });
  assert.equal(ask.status, 200);
  assert.equal(ask.body.data.source, 'mock');
  assert.ok(ask.body.data.reply);
  assert.ok(Array.isArray(ask.body.data.steps));

  const search = await agentA
    .post('/api/tutor/search-question')
    .send({ subjectId: 'math', questionText: '一个圆的半径是3厘米，求周长。' });
  assert.equal(search.status, 200);
  assert.equal(search.body.data.source, 'mock');
  assert.ok(Array.isArray(search.body.data.steps));

  const writing = await agentA.post('/api/tutor/writing').send({ subjectId: 'chinese', prompt: '难忘的一天' });
  assert.equal(writing.status, 200);
  assert.ok(writing.body.data.outline);
  assert.ok(writing.body.data.comments);

  const reading = await agentA
    .post('/api/tutor/reading')
    .send({ subjectId: 'chinese', passage: '小草从石缝里钻出来。', questions: ['这段话赞美了什么？'] });
  assert.equal(reading.status, 200);
  assert.ok(reading.body.data.approach);
  assert.ok(reading.body.data.answers.length === 1);

  const speaking = await agentA.post('/api/tutor/speaking').send({ subjectId: 'english', sentence: 'Hello' });
  assert.equal(speaking.status, 200);
  assert.ok(speaking.body.data.demoAudioUrl);
});

test('AC-7: invalid upload type is rejected with readable error', async () => {
  const res = await agentA
    .post('/api/tutor/ask')
    .field('subjectId', 'math')
    .field('question', 'test')
    .attach('image', Buffer.from('not an image'), { filename: 'a.txt', contentType: 'text/plain' });
  assert.equal(res.status, 400);
  assert.equal(res.body.code, 'INVALID_FILE_TYPE');
});

test('AC-6: rewards accumulate and badge thresholds work', async () => {
  const rewards = await agentA.get('/api/rewards');
  assert.equal(rewards.status, 200);
  assert.ok(rewards.body.data.points > 0);
  assert.equal(rewards.body.data.badges.length, 3);
  const unlocked = rewards.body.data.badges.filter((b) => b.unlocked);
  assert.ok(unlocked.length >= 1, 'at least one badge unlocked after many practices');
});

test('AC-8: data clear resets learning data but keeps accounts and question bank', async () => {
  const clear = await agentA.post('/api/data/clear').send({ confirm: 'CLEAR' });
  assert.equal(clear.status, 200);

  const progress = await agentA.get('/api/progress');
  assert.equal(progress.body.data.practiceCount, 0);
  const wrong = await agentA.get('/api/wrong-book');
  assert.equal(wrong.body.data.items.length, 0);
  const rewards = await agentA.get('/api/rewards');
  assert.equal(rewards.body.data.points, 0);

  const subjects = await agentA.get('/api/subjects');
  assert.equal(subjects.body.data.subjects.length, 4);

  const relogin = await request(app).post('/api/auth/login').send({ username: 'student_a', password: 'student123' });
  assert.equal(relogin.status, 200);
});

test('security: quiz payload never contains answer field', async () => {
  const res = await agentA.get('/api/quiz?subjectId=science&count=10');
  assert.equal(res.status, 200);
  assert.ok(!JSON.stringify(res.body).includes('"answer"'));
});

test('security: quiz submit rejects cross-subject and nonexistent ids without awarding points', async () => {
  const before = (await agentA.get('/api/rewards')).body.data.points;
  const quiz = await agentA.get('/api/quiz?subjectId=math&count=1');
  const questionId = quiz.body.data.questions[0].id;

  const cross = await agentA
    .post('/api/quiz/submit')
    .send({ subjectId: 'english', answers: [{ questionId, answer: '' }] });
  assert.equal(cross.status, 400);
  assert.equal(cross.body.code, 'INVALID_QUESTION');

  const missing = await agentA
    .post('/api/quiz/submit')
    .send({ subjectId: 'math', answers: [{ questionId: 'does_not_exist', answer: '' }] });
  assert.equal(missing.status, 400);
  assert.equal(missing.body.code, 'INVALID_QUESTION');

  const duplicate = await agentA
    .post('/api/quiz/submit')
    .send({ subjectId: 'math', answers: [{ questionId, answer: '' }, { questionId, answer: '' }] });
  assert.equal(duplicate.status, 400);
  assert.equal(duplicate.body.code, 'DUPLICATE_QUESTION');

  const after = (await agentA.get('/api/rewards')).body.data.points;
  assert.equal(after, before, 'invalid submissions must not award points');
});

test('security: review grading is server-side and rewards are one-time', async () => {
  const quiz = await agentA.get('/api/quiz?subjectId=science&count=1');
  const questionId = quiz.body.data.questions[0].id;
  const submit = await agentA
    .post('/api/quiz/submit')
    .send({ subjectId: 'science', answers: [{ questionId, answer: '' }] });
  assert.equal(submit.status, 200);

  const planRes = await agentA.post('/api/review-plan').send({ subjectId: 'science' });
  const task = planRes.body.data.plans[0].tasks.find((t) => t.status === 'todo');
  assert.ok(task);
  assert.ok(!Object.hasOwn(task, 'answer'), 'todo task must not expose the standard answer');

  const missing = await agentA.patch(`/api/review-plan/tasks/${task.id}`).send({ status: 'done' });
  assert.equal(missing.status, 400);
  assert.equal(missing.body.code, 'MISSING_ANSWER');

  const wrong = await agentA
    .patch(`/api/review-plan/tasks/${task.id}`)
    .send({ status: 'done', answer: 'definitely-wrong-answer' });
  assert.equal(wrong.status, 200);
  assert.equal(wrong.body.data.correct, false);

  const before = (await agentA.get('/api/rewards')).body.data.points;
  await agentA.patch(`/api/review-plan/tasks/${task.id}`).send({ status: 'todo' });
  const again = await agentA
    .patch(`/api/review-plan/tasks/${task.id}`)
    .send({ status: 'done', answer: await getCorrectAnswer(task.questionId) });
  assert.equal(again.status, 200);
  assert.equal(again.body.data.correct, true);
  assert.equal(again.body.data.rewards, null, 'reward must not be granted twice');
  assert.equal((await agentA.get('/api/rewards')).body.data.points, before);

  const wrongBook = await agentA.get('/api/wrong-book?subjectId=science');
  const item = wrongBook.body.data.items.find((i) => i.questionId === task.questionId);
  assert.equal(item.resolved, true, 'correct server-side grading resolves the wrong item');
});

test('security: failed upload removes orphan file and parent can clear demo data', async () => {
  const uploads = path.join(process.env.DATA_DIR, 'uploads');
  const before = fs.readdirSync(uploads).length;
  const png = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82]);

  const res = await agentA
    .post('/api/tutor/ask')
    .field('subjectId', 'not-a-subject')
    .field('question', 'test')
    .attach('image', png, { filename: 'a.png', contentType: 'image/png' });
  assert.equal(res.status, 400);
  assert.equal(res.body.code, 'INVALID_SUBJECT');
  assert.equal(fs.readdirSync(uploads).length, before, 'invalid request must not leave orphan upload');

  const clear = await agentParent.post('/api/data/clear').send({ confirm: 'CLEAR' });
  assert.equal(clear.status, 200);
  assert.ok(clear.body.data.cleared);
});
