import { Router } from 'express';
import { ok, asyncHandler } from '../utils/http.js';
import { requireRole } from '../middlewares/session.js';
import { parentOverview, weeklyReport } from '../services/progressService.js';

const router = Router();
router.use(requireRole('parent'));

router.get(
  '/overview',
  asyncHandler(async (req, res) => {
    ok(res, { students: parentOverview(req.user.id) });
  })
);

router.get(
  '/weekly-report',
  asyncHandler(async (req, res) => {
    ok(res, { students: weeklyReport(req.user.id, req.query.week || null) });
  })
);

export default router;
