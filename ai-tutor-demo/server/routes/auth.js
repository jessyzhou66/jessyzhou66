import { Router } from 'express';
import { login, logout, me } from '../services/authService.js';
import { requireAuth } from '../middlewares/session.js';
import { ok, asyncHandler, ApiError } from '../utils/http.js';
import { config } from '../config.js';

const router = Router();

const loginAttempts = new Map();
function loginLimiter(req, res, next) {
  const key = req.ip || 'unknown';
  const now = Date.now();
  const entry = loginAttempts.get(key) || { count: 0, resetAt: now + 60_000 };
  if (now > entry.resetAt) {
    entry.count = 0;
    entry.resetAt = now + 60_000;
  }
  if (entry.count >= 10) {
    return next(new ApiError(429, 'TOO_MANY_REQUESTS', '登录尝试过于频繁，请稍后再试'));
  }
  loginAttempts.set(key, entry);
  req.registerLoginFailure = () => {
    loginAttempts.get(key).count += 1;
  };
  if (loginAttempts.size > 1000) {
    for (const [ip, value] of loginAttempts) if (now > value.resetAt) loginAttempts.delete(ip);
  }
  next();
}

router.post(
  '/login',
  loginLimiter,
  asyncHandler(async (req, res) => {
    const { username, password } = req.body || {};
    if (!username || !password) throw new ApiError(400, 'INVALID_INPUT', '请输入账号和密码');
    let result;
    try {
      result = login(String(username).trim(), String(password));
    } catch (err) {
      req.registerLoginFailure?.();
      throw err;
    }
    res.cookie('sid', result.token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: false,
      maxAge: config.sessionTtlMs,
      path: '/',
    });
    ok(res, { user: result.user });
  })
);

router.post(
  '/logout',
  requireAuth,
  asyncHandler(async (req, res) => {
    logout(req.user.sessionId);
    res.clearCookie('sid', { path: '/' });
    ok(res, { ok: true });
  })
);

router.get(
  '/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    ok(res, { user: me(req.user.id) });
  })
);

export default router;
