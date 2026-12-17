import { Router } from 'express';
import { ok, asyncHandler } from '../utils/http.js';
import { requireRole } from '../middlewares/session.js';
import { getSubjects } from '../services/subjectService.js';

const router = Router();
router.get(
  '/',
  requireRole('student'),
  asyncHandler(async (req, res) => {
    ok(res, { subjects: getSubjects() });
  })
);
export default router;
