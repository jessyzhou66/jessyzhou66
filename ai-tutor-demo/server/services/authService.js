import { getDb } from '../db/index.js';
import { id, nowIso, verifyPassword, sha256 } from '../db/helpers.js';
import { config } from '../config.js';
import { ApiError } from '../utils/http.js';

export function login(username, password) {
  const db = getDb();
  const user = db.prepare('SELECT * FROM users WHERE username = ?').get(username);
  if (!user || !password) throw new ApiError(401, 'INVALID_CREDENTIALS', '账号或密码错误');
  const valid = verifyPassword(password, user.password_salt, user.password_hash);
  if (!valid) throw new ApiError(401, 'INVALID_CREDENTIALS', '账号或密码错误');

  const token = id('') + id('');
  const expiresAt = new Date(Date.now() + config.sessionTtlMs).toISOString();
  db.prepare('INSERT INTO sessions (id, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)').run(
    sha256(token),
    user.id,
    nowIso(),
    expiresAt
  );

  const payload = {
    id: user.id,
    username: user.username,
    role: user.role,
    name: user.display_name,
  };
  if (user.role === 'parent') {
    payload.students = db
      .prepare(
        `SELECT u.id, u.display_name AS name FROM parent_bindings b JOIN users u ON u.id = b.student_id WHERE b.parent_id = ?`
      )
      .all(user.id);
  }
  return { token, user: payload };
}

export function logout(sessionId) {
  const db = getDb();
  if (sessionId) db.prepare('DELETE FROM sessions WHERE id = ?').run(sessionId);
}

export function me(userId) {
  const db = getDb();
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
  if (!user) throw new ApiError(401, 'UNAUTHENTICATED', '会话已失效');
  const payload = { id: user.id, username: user.username, role: user.role, name: user.display_name };
  if (user.role === 'parent') {
    payload.students = db
      .prepare(
        `SELECT u.id, u.display_name AS name FROM parent_bindings b JOIN users u ON u.id = b.student_id WHERE b.parent_id = ?`
      )
      .all(user.id);
  }
  return payload;
}

export function boundStudents(parentId) {
  const db = getDb();
  return db
    .prepare('SELECT u.id, u.display_name AS name FROM parent_bindings b JOIN users u ON u.id = b.student_id WHERE b.parent_id = ?')
    .all(parentId);
}
