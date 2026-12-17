import { Router } from 'express';
import { ok, asyncHandler } from '../utils/http.js';
import { requireRole } from '../middlewares/session.js';
import { getProgress } from '../services/progressService.js';

const router = Router();

router.get(
  '/',
  requireRole('student'),
  asyncHandler(async (req, res) => {
    ok(res, getProgress(req.user.id, req.query.subjectId || null));
  })
);

export default router;
