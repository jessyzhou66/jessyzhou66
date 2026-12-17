import { Router } from 'express';
import { ok, asyncHandler } from '../utils/http.js';
import { requireAuth } from '../middlewares/session.js';
import { clearData } from '../services/dataService.js';

const router = Router();

router.post(
  '/clear',
  requireAuth,
  asyncHandler(async (req, res) => {
    const { confirm } = req.body || {};
    ok(res, clearData(req.user, confirm));
  })
);

export default router;
