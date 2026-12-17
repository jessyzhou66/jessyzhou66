import path from 'node:path';
import crypto from 'node:crypto';
import multer from 'multer';
import { config, ensureDirs } from '../config.js';

const ALLOWED = new Set(['image/jpeg', 'image/png', 'image/webp']);
const EXT = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' };

const storage = multer.diskStorage({
  destination(req, file, cb) {
    ensureDirs();
    cb(null, config.uploadsDir);
  },
  filename(req, file, cb) {
    const ext = EXT[file.mimetype] || path.extname(file.originalname) || '.bin';
    cb(null, `${crypto.randomBytes(12).toString('hex')}${ext}`);
  },
});

const uploader = multer({
  storage,
  limits: { fileSize: config.maxUploadBytes },
  fileFilter(req, file, cb) {
    if (!ALLOWED.has(file.mimetype)) {
      const err = new Error('仅支持 jpg/png/webp 图片');
      err.status = 400;
      err.code = 'INVALID_FILE_TYPE';
      return cb(err);
    }
    cb(null, true);
  },
});

export function singleImage(field = 'image') {
  const handler = uploader.single(field);
  return (req, res, next) => {
    handler(req, res, (err) => {
      if (err) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          err.status = 413;
          err.code = 'FILE_TOO_LARGE';
          err.message = `图片过大，最大 ${config.maxUploadBytes / 1024 / 1024}MB`;
        }
        return next(err);
      }
      next();
    });
  };
}
