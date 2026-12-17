import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { useAuth } from '../state/AuthContext.jsx';
import { CompanionDuck, ErrorState, Loading } from '../components.jsx';

export default function ParentApp() {
  const { user, logout } = useAuth();
  const [overview, setOverview] = useState(null);
  const [weekly, setWeekly] = useState(null);
  const [tab, setTab] = useState('overview');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [clearing, setClearing] = useState(false);

  const load = () => {
    setError('');
    Promise.all([api.parentOverview(), api.parentWeekly()])
      .then(([o, w]) => {
        setOverview(o.students);
        setWeekly(w.students);
      })
      .catch((e) => setError(e.message));
  };
  useEffect(load, []);

  const clear = async () => {
    if (!window.confirm('确定要清除两个孩子的演示学习数据吗？账号与题库会保留。')) return;
    setClearing(true);
    setError('');
    try {
      await api.clearData();
      setMessage('两个孩子的演示学习数据已清除。');
      load();
    } catch (e) {
      setError(e.message);
    } finally {
      setClearing(false);
    }
  };

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="brand">
          <CompanionDuck size={44} />
          <div>
            <strong>家长工作台</strong>
            <div className="muted small">你好，{user?.name} · 只读查看孩子学习情况</div>
          </div>
        </div>
        <div className="header-actions">
          <button className="btn btn-ghost btn-small" onClick={clear} disabled={clearing}>
            {clearing ? '清除中…' : '清除演示数据'}
          </button>
          <button className="btn btn-ghost btn-small" onClick={logout}>
            退出登录
          </button>
        </div>
      </header>

      <nav className="main-nav">
        <button className={`nav-item ${tab === 'overview' ? 'active' : ''}`} onClick={() => setTab('overview')}>
          学习概况
        </button>
        <button className={`nav-item ${tab === 'weekly' ? 'active' : ''}`} onClick={() => setTab('weekly')}>
          周报基础视图
        </button>
        <button className="nav-item" onClick={load}>
          刷新
        </button>
      </nav>

      <main className="app-main">
        <ErrorState message={error} onRetry={load} />
        {message && <p className="ok-text">{message}</p>}
        {!overview && !error && <Loading />}

        {tab === 'overview' && overview && (
          <div className="parent-grid">
            {overview.map((s) => (
              <div className="card" key={s.student.id}>
                <div className="result-head">
                  <h2>{s.student.name}</h2>
                  <span className="tag">学生</span>
                </div>
                <div className="stat-grid">
                  <div className="stat">
                    <span className="stat-value">{s.practiceCount}</span>
                    <span className="muted">练习次数</span>
                  </div>
                  <div className="stat">
                    <span className="stat-value">{Math.round(s.accuracy * 100)}%</span>
                    <span className="muted">正确率</span>
                  </div>
                  <div className="stat">
                    <span className="stat-value">{s.points}</span>
                    <span className="muted">积分</span>
                  </div>
                </div>
                <h4>薄弱知识点</h4>
                {s.weakTopics.length === 0 ? (
                  <p className="muted small">暂无（需至少练习 2 次）。</p>
                ) : (
                  <ul className="weak-list">
                    {s.weakTopics.map((w) => (
                      <li key={w.topicId}>
                        <span>{w.topicName}</span>
                        <span className="muted">正确率 {Math.round(w.accuracy * 100)}%</span>
                      </li>
                    ))}
                  </ul>
                )}
                <h4>已获勋章</h4>
                <p className="muted small">{s.badges.length ? s.badges.join('、') : '暂无'}</p>
              </div>
            ))}
          </div>
        )}

        {tab === 'weekly' && weekly && (
          <div className="parent-grid">
            {weekly.map((s) => (
              <div className="card" key={s.student.id}>
                <div className="result-head">
                  <h2>{s.student.name}</h2>
                  <span className="tag">{s.week}</span>
                </div>
                <div className="stat-grid">
                  <div className="stat">
                    <span className="stat-value">{s.practiceCount}</span>
                    <span className="muted">本周练习</span>
                  </div>
                  <div className="stat">
                    <span className="stat-value">{Math.round(s.accuracy * 100)}%</span>
                    <span className="muted">本周正确率</span>
                  </div>
                </div>
                <h4>学科分布</h4>
                {s.subjectBreakdown.length === 0 ? (
                  <p className="muted small">本周暂无练习记录。</p>
                ) : (
                  <ul className="weak-list">
                    {s.subjectBreakdown.map((b) => (
                      <li key={b.subjectName}>
                        <span>{b.subjectName}</span>
                        <span className="muted">
                          {b.practiceCount} 题 · 正确率 {Math.round(b.accuracy * 100)}%
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
                <h4>薄弱知识点</h4>
                {s.weakTopics.length === 0 ? (
                  <p className="muted small">暂无。</p>
                ) : (
                  <ul className="weak-list">
                    {s.weakTopics.map((w) => (
                      <li key={w.topicId}>
                        <span>{w.topicName}</span>
                        <span className="muted">正确率 {Math.round(w.accuracy * 100)}%</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
