import { Router } from 'express';
import { ok, asyncHandler, ApiError } from '../utils/http.js';
import { requireRole } from '../middlewares/session.js';
import { getWrongBook, masterWrong, getReviewPlan, generateReviewPlan, updateTask } from '../services/reviewService.js';

const router = Router();

router.get(
  '/wrong-book',
  requireRole('student'),
  asyncHandler(async (req, res) => {
    ok(res, { items: getWrongBook(req.user.id, req.query.subjectId || null) });
  })
);

router.post(
  '/wrong-book/:questionId/master',
  requireRole('student'),
  asyncHandler(async (req, res) => {
    ok(res, masterWrong(req.user.id, req.params.questionId));
  })
);

router.get(
  '/review-plan',
  requireRole('student'),
  asyncHandler(async (req, res) => {
    ok(res, { plans: getReviewPlan(req.user.id, req.query.subjectId || null) });
  })
);

router.post(
  '/review-plan',
  requireRole('student'),
  asyncHandler(async (req, res) => {
    const { subjectId } = req.body || {};
    if (!subjectId) throw new ApiError(400, 'INVALID_INPUT', '请选择科目');
    ok(res, { plans: generateReviewPlan(req.user.id, subjectId) });
  })
);

router.patch(
  '/review-plan/tasks/:id',
  requireRole('student'),
  asyncHandler(async (req, res) => {
    const { status, answer } = req.body || {};
    if (!status) throw new ApiError(400, 'INVALID_INPUT', '请提供任务状态');
    ok(res, updateTask(req.user.id, req.params.id, status, answer));
  })
);

export default router;
