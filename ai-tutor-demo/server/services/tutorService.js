import fs from 'node:fs';
import path from 'node:path';
import { config } from '../config.js';
import { getDb } from '../db/index.js';
import { id, nowIso } from '../db/helpers.js';
import * as gateway from '../llm/gateway.js';
import { ApiError } from '../utils/http.js';

function subjectRow(subjectId) {
  const db = getDb();
  const subject = db.prepare('SELECT * FROM subjects WHERE id = ?').get(subjectId || '');
  if (!subject) throw new ApiError(400, 'INVALID_SUBJECT', '科目不存在');
  return subject;
}

function topicRow(topicId, subjectId) {
  const db = getDb();
  if (!topicId) return null;
  const topic = db.prepare('SELECT * FROM topics WHERE id = ? AND subject_id = ?').get(topicId, subjectId);
  if (!topic) throw new ApiError(400, 'INVALID_TOPIC', '知识点不属于该科目');
  return topic;
}

function saveMedia(studentId, file) {
  if (!file) return null;
  const db = getDb();
  const mediaId = id('media');
  db.prepare('INSERT INTO media (id, student_id, filename, mime, bytes, created_at) VALUES (?, ?, ?, ?, ?, ?)').run(
    mediaId,
    studentId,
    file.filename,
    file.mimetype,
    file.size,
    nowIso()
  );
  return mediaId;
}

function imageDataUrl(file) {
  if (!file) return null;
  const bytes = fs.readFileSync(path.join(config.uploadsDir, file.filename));
  return `data:${file.mimetype};base64,${bytes.toString('base64')}`;
}

function createConversation(studentId, subjectId, kind) {
  const db = getDb();
  const convId = id('conv');
  db.prepare('INSERT INTO conversations (id, student_id, subject_id, kind, created_at) VALUES (?, ?, ?, ?, ?)').run(
    convId,
    studentId,
    subjectId,
    kind,
    nowIso()
  );
  return convId;
}

function addMessage(conversationId, role, content, imageId, source) {
  const db = getDb();
  db.prepare(
    'INSERT INTO messages (id, conversation_id, role, content, image_id, source, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
  ).run(id('msg'), conversationId, role, content, imageId || null, source || null, nowIso());
}

export async function ask(studentId, { subjectId, topicId, question, file, kind = 'ask' }) {
  const subject = subjectRow(subjectId);
  const topic = topicRow(topicId, subject.id);
  const text = (question || '').trim();
  if (!text && !file) throw new ApiError(400, 'EMPTY_QUESTION', '请输入问题或上传题目图片');
  const imageId = saveMedia(studentId, file);
  const convId = createConversation(studentId, subject.id, kind);
  addMessage(convId, 'user', text || '（上传了题目图片）', imageId, null);

  const result = await gateway.generate(kind, {
    subjectName: subject.name,
    topicName: topic?.name,
    question: text,
    hasImage: Boolean(file),
    imageDataUrl: imageDataUrl(file),
  });
  const content = result.content;
  addMessage(convId, 'assistant', JSON.stringify(content), null, result.source);

  return {
    reply: content.reply,
    steps: content.steps,
    source: result.source,
    warning: result.warning,
    conversationId: convId,
    imageId,
  };
}

export async function writing(studentId, { prompt, outline }) {
  const result = await gateway.generate('writing', { prompt, outline });
  return { ...result.content, source: result.source, warning: result.warning };
}

export async function reading(studentId, { passage, questions }) {
  const result = await gateway.generate('reading', { passage, questions });
  return { ...result.content, source: result.source, warning: result.warning };
}

export function speaking({ sentence }) {
  return {
    sentence: sentence || 'Hello, I am a sixth grader in Shenzhen.',
    demoAudioUrl: '/audio/english-demo.wav',
    source: 'placeholder',
    note: 'Demo 演示：示范音频为占位资源，录音回放使用浏览器能力。',
  };
}
