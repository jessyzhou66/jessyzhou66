import fs from 'node:fs';
import path from 'node:path';
import { Router } from 'express';
import { getDb } from '../db/index.js';
import { config } from '../config.js';
import { requireAuth } from '../middlewares/session.js';
import { asyncHandler, ApiError } from '../utils/http.js';

const router = Router();

router.get(
  '/:id',
  requireAuth,
  asyncHandler(async (req, res) => {
    const db = getDb();
    const media = db.prepare('SELECT * FROM media WHERE id = ?').get(req.params.id);
    if (!media) throw new ApiError(404, 'NOT_FOUND', '图片不存在');

    if (req.user.role === 'student' && media.student_id !== req.user.id) {
      throw new ApiError(403, 'FORBIDDEN', '无权访问该图片');
    }
    if (req.user.role === 'parent') {
      const binding = db
        .prepare('SELECT 1 FROM parent_bindings WHERE parent_id = ? AND student_id = ?')
        .get(req.user.id, media.student_id);
      if (!binding) throw new ApiError(403, 'FORBIDDEN', '无权访问该图片');
    }

    const filePath = path.join(config.uploadsDir, media.filename);
    if (!fs.existsSync(filePath)) throw new ApiError(404, 'NOT_FOUND', '图片文件已不存在');
    res.setHeader('Content-Type', media.mime);
    fs.createReadStream(filePath).pipe(res);
  })
);

export default router;
