import { sha256 } from '../db/helpers.js';
import { getDb } from '../db/index.js';

export function attachSession(req, res, next) {
  req.user = null;
  const token = req.cookies?.sid;
  if (!token) return next();
  try {
    const db = getDb();
    const row = db
      .prepare(
        `SELECT s.id AS session_id, s.expires_at, u.id, u.username, u.display_name, u.role
         FROM sessions s JOIN users u ON u.id = s.user_id
         WHERE s.id = ?`
      )
      .get(sha256(token));
    if (!row) return next();
    if (new Date(row.expires_at).getTime() < Date.now()) {
      db.prepare('DELETE FROM sessions WHERE id = ?').run(row.session_id);
      return next();
    }
    req.user = {
      id: row.id,
      username: row.username,
      name: row.display_name,
      role: row.role,
      sessionId: row.session_id,
    };
  } catch (err) {
    return next(err);
  }
  next();
}

export function requireAuth(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ code: 'UNAUTHENTICATED', data: null, error: { message: '请先登录', retryable: false } });
  }
  next();
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ code: 'UNAUTHENTICATED', data: null, error: { message: '请先登录', retryable: false } });
    }
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ code: 'FORBIDDEN', data: null, error: { message: '当前角色无权访问该功能', retryable: false } });
    }
    next();
  };
}
