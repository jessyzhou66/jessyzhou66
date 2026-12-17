import { Router } from 'express';
import { ok, asyncHandler, ApiError } from '../utils/http.js';
import { requireRole } from '../middlewares/session.js';
import { getQuiz, gradeQuiz } from '../services/quizService.js';

const router = Router();

router.get(
  '/',
  requireRole('student'),
  asyncHandler(async (req, res) => {
    const { subjectId, topicId, count } = req.query;
    if (!subjectId) throw new ApiError(400, 'INVALID_INPUT', '请选择科目');
    const result = getQuiz(subjectId, topicId, count);
    ok(res, result);
  })
);

router.post(
  '/submit',
  requireRole('student'),
  asyncHandler(async (req, res) => {
    const { subjectId, answers } = req.body || {};
    if (!subjectId) throw new ApiError(400, 'INVALID_INPUT', '请选择科目');
    const result = gradeQuiz(req.user.id, subjectId, answers);
    ok(res, result);
  })
);

export default router;
