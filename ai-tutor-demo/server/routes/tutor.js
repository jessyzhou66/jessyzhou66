import fs from 'node:fs';
import path from 'node:path';
import { Router } from 'express';
import { ok, asyncHandler, ApiError } from '../utils/http.js';
import { requireRole } from '../middlewares/session.js';
import { singleImage } from '../middlewares/upload.js';
import { config } from '../config.js';
import * as tutor from '../services/tutorService.js';

const router = Router();

function uploadedPath(file) {
  return path.join(config.uploadsDir, file.filename);
}

function removeUpload(file) {
  if (!file) return;
  try {
    fs.unlinkSync(uploadedPath(file));
  } catch {
    /* ignore */
  }
}

function assertImageContent(file) {
  if (!file) return;
  const bytes = fs.readFileSync(uploadedPath(file));
  const isPng = bytes.length >= 8 && bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  const isJpg = bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  const isWebp =
    bytes.length >= 12 && bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP';
  if (!isPng && !isJpg && !isWebp) throw new ApiError(400, 'INVALID_FILE_TYPE', '图片内容格式无效');
}

async function withUploadCleanup(req, handler) {
  try {
    return await handler();
  } catch (err) {
    removeUpload(req.file);
    throw err;
  }
}

router.post(
  '/ask',
  requireRole('student'),
  singleImage('image'),
  asyncHandler(async (req, res) => {
    const result = await withUploadCleanup(req, async () => {
      const { subjectId, topicId, question } = req.body || {};
      if (!subjectId) throw new ApiError(400, 'INVALID_INPUT', '请选择科目');
      assertImageContent(req.file);
      return tutor.ask(req.user.id, { subjectId, topicId, question, file: req.file, kind: 'ask' });
    });
    ok(res, result);
  })
);

router.post(
  '/search-question',
  requireRole('student'),
  singleImage('image'),
  asyncHandler(async (req, res) => {
    const result = await withUploadCleanup(req, async () => {
      const { subjectId, topicId, questionText } = req.body || {};
      if (!subjectId) throw new ApiError(400, 'INVALID_INPUT', '请选择科目');
      if (!questionText && !req.file) throw new ApiError(400, 'EMPTY_QUESTION', '请上传题目图片或输入题目文字');
      assertImageContent(req.file);
      return tutor.ask(req.user.id, {
        subjectId,
        topicId,
        question: questionText,
        file: req.file,
        kind: 'search',
      });
    });
    ok(res, result);
  })
);

router.post(
  '/writing',
  requireRole('student'),
  asyncHandler(async (req, res) => {
    const { prompt, outline } = req.body || {};
    if (!prompt) throw new ApiError(400, 'INVALID_INPUT', '请填写作文题目');
    const result = await tutor.writing(req.user.id, { prompt, outline });
    ok(res, result);
  })
);

router.post(
  '/reading',
  requireRole('student'),
  asyncHandler(async (req, res) => {
    const { passage, questions } = req.body || {};
    if (!passage) throw new ApiError(400, 'INVALID_INPUT', '请填写阅读材料');
    const list = Array.isArray(questions)
      ? questions
      : String(questions || '')
          .split(/\n+/)
          .map((s) => s.trim())
          .filter(Boolean);
    const result = await tutor.reading(req.user.id, { passage, questions: list });
    ok(res, result);
  })
);

router.post(
  '/speaking',
  requireRole('student'),
  asyncHandler(async (req, res) => {
    ok(res, tutor.speaking(req.body || {}));
  })
);

export default router;
