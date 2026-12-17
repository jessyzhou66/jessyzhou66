import { Router } from 'express';
import { ok, asyncHandler } from '../utils/http.js';
import { requireRole } from '../middlewares/session.js';
import { getRewards } from '../services/rewardService.js';

const router = Router();

router.get(
  '/',
  requireRole('student'),
  asyncHandler(async (req, res) => {
    ok(res, getRewards(req.user.id));
  })
);

export default router;
