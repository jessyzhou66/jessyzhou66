import { useState } from 'react';
import { useAuth } from '../state/AuthContext.jsx';
import { CompanionDuck, ErrorState } from '../components.jsx';

const ACCOUNTS = [
  { username: 'student_a', label: '学生 A（小A）' },
  { username: 'student_b', label: '学生 B（小B）' },
  { username: 'parent', label: '家长（查看两个孩子）' },
];

export default function LoginPage() {
  const { login } = useAuth();
  const [username, setUsername] = useState('student_a');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await login(username.trim(), password);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const pick = (account) => {
    setUsername(account.username);
  };

  return (
    <div className="login-page">
      <div className="login-hero">
        <CompanionDuck size={120} mood="celebrate" />
        <h1>深圳六年级 AI 家教</h1>
        <p className="muted">语文 · 数学 · 英语 · 科学 ｜ 问答讲解 · 闯关练习 · 错题复习</p>
      </div>
      <form className="card login-card" onSubmit={submit}>
        <h2>登录</h2>
        <label className="field">
          <span>账号</span>
          <input value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" />
        </label>
        <label className="field">
          <span>密码</span>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
          />
        </label>
        <ErrorState message={error} />
        <button className="btn btn-primary btn-block" type="submit" disabled={busy}>
          {busy ? '登录中…' : '登录'}
        </button>
        <div className="account-list">
          <p className="muted small">演示账号（口令见 README）：</p>
          {ACCOUNTS.map((a) => (
            <button type="button" className="chip" key={a.username} onClick={() => pick(a)}>
              {a.label}
            </button>
          ))}
        </div>
      </form>
    </div>
  );
}
