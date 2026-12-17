import { useEffect, useRef, useState } from 'react';
import { api } from '../api.js';
import { useAuth } from '../state/AuthContext.jsx';
import { CompanionDuck, SourceBadge, ErrorState, Loading, EmptyState } from '../components.jsx';

const BASE_NAV = [
  { key: 'home', label: '首页' },
  { key: 'ask', label: 'AI 问答' },
  { key: 'search', label: '拍照搜题' },
  { key: 'quiz', label: '闯关练习' },
  { key: 'wrongbook', label: '错题本' },
  { key: 'review', label: '复习计划' },
  { key: 'profile', label: '学习档案' },
  { key: 'rewards', label: '积分勋章' },
];

function formatAnswer(type, answer) {
  const text = String(answer ?? '').trim();
  if (!text) return '（未作答）';
  if (type === 'judge') {
    const value = text.toLowerCase();
    if (['true', '对', '正确', '1', '√', 'yes'].includes(value)) return '对';
    if (['false', '错', '错误', '0', '×', 'no'].includes(value)) return '错';
    return text;
  }
  return answer;
}

export default function StudentApp() {
  const { user, logout } = useAuth();
  const [subjects, setSubjects] = useState([]);
  const [subjectId, setSubjectId] = useState('');
  const [view, setView] = useState('home');
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .subjects()
      .then((d) => {
        setSubjects(d.subjects);
        if (d.subjects[0]) setSubjectId(d.subjects[0].id);
      })
      .catch((e) => setError(e.message));
  }, []);

  const subject = subjects.find((s) => s.id === subjectId);

  const nav = [...BASE_NAV];
  if (subjectId === 'chinese') {
    nav.splice(2, 0, { key: 'writing', label: '作文辅导' }, { key: 'reading', label: '阅读辅导' });
  }
  if (subjectId === 'english') {
    nav.splice(2, 0, { key: 'speaking', label: '口语跟读' });
  }

  const renderView = () => {
    if (!subject) return <Loading text="正在加载科目…" />;
    switch (view) {
      case 'ask':
        return <AskView subject={subject} />;
      case 'search':
        return <SearchView subject={subject} />;
      case 'quiz':
        return <QuizView subject={subject} />;
      case 'wrongbook':
        return <WrongBookView subject={subject} />;
      case 'review':
        return <ReviewView subject={subject} />;
      case 'profile':
        return <ProfileView subject={subject} />;
      case 'rewards':
        return <RewardsView />;
      case 'writing':
        return <WritingView />;
      case 'reading':
        return <ReadingView />;
      case 'speaking':
        return <SpeakingView />;
      default:
        return <HomeView subject={subject} onNavigate={setView} />;
    }
  };

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="brand">
          <CompanionDuck size={44} />
          <div>
            <strong>懂了鸭 · 六年级 AI 家教</strong>
            <div className="muted small">你好，{user?.name}</div>
          </div>
        </div>
        <div className="header-actions">
          <button className="btn btn-ghost btn-small" onClick={logout}>
            退出登录
          </button>
        </div>
      </header>

      {subjects.length > 0 && (
        <div className="subject-tabs" role="tablist" aria-label="科目切换">
          {subjects.map((s) => (
            <button
              key={s.id}
              role="tab"
              aria-selected={s.id === subjectId}
              className={`subject-tab ${s.id === subjectId ? 'active' : ''}`}
              onClick={() => {
                setSubjectId(s.id);
                setView('home');
              }}
            >
              <span className="subject-name">{s.name}</span>
              <span className="subject-book">{s.textbook}</span>
            </button>
          ))}
        </div>
      )}

      <nav className="main-nav">
        {nav.map((item) => (
          <button
            key={item.key}
            className={`nav-item ${view === item.key ? 'active' : ''}`}
            onClick={() => setView(item.key)}
          >
            {item.label}
          </button>
        ))}
      </nav>

      <main className="app-main">
        <ErrorState message={error} />
        {renderView()}
      </main>
    </div>
  );
}

function HomeView({ subject, onNavigate }) {
  return (
    <div className="stack">
      <section className="hero-card card">
        <div>
          <h2>
            {subject.name} · <span className="muted">{subject.textbook}</span>
          </h2>
          <p className="muted">先听 AI 讲解，再做闯关练习，错题自动进入错题本，形成学习闭环。</p>
        </div>
        <CompanionDuck size={90} mood="celebrate" />
      </section>

      <section className="card">
        <h3>知识点</h3>
        <div className="topic-grid">
          {subject.topics.map((t) => (
            <div className="topic-card" key={t.id}>
              <span>{t.name}</span>
              <div className="topic-actions">
                <button className="btn btn-small" onClick={() => onNavigate('ask')}>
                  问一问
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="card">
        <h3>快捷入口</h3>
        <div className="quick-grid">
          <button className="quick" onClick={() => onNavigate('quiz')}>
            🎯 闯关练习
          </button>
          <button className="quick" onClick={() => onNavigate('search')}>
            📷 拍照搜题
          </button>
          <button className="quick" onClick={() => onNavigate('wrongbook')}>
            📕 错题本
          </button>
          <button className="quick" onClick={() => onNavigate('review')}>
            🔁 复习计划
          </button>
          {subject.id === 'chinese' && (
            <>
              <button className="quick" onClick={() => onNavigate('writing')}>
                ✍️ 作文辅导
              </button>
              <button className="quick" onClick={() => onNavigate('reading')}>
                📖 阅读辅导
              </button>
            </>
          )}
          {subject.id === 'english' && (
            <button className="quick" onClick={() => onNavigate('speaking')}>
              🎤 口语跟读
            </button>
          )}
          <button className="quick" onClick={() => onNavigate('rewards')}>
            🏅 积分勋章
          </button>
        </div>
      </section>
    </div>
  );
}

function AskView({ subject }) {
  const [topicId, setTopicId] = useState('');
  const [question, setQuestion] = useState('');
  const [file, setFile] = useState(null);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    setResult(null);
    try {
      const form = new FormData();
      form.append('subjectId', subject.id);
      if (topicId) form.append('topicId', topicId);
      if (question.trim()) form.append('question', question.trim());
      if (file) form.append('image', file);
      const d = await api.ask(form);
      setResult(d);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="stack">
      <form className="card" onSubmit={submit}>
        <h2>AI 问答讲解</h2>
        <p className="muted">选择知识点，输入问题或上传题目图片，得到分步讲解。</p>
        <label className="field">
          <span>知识点（可选）</span>
          <select value={topicId} onChange={(e) => setTopicId(e.target.value)}>
            <option value="">综合提问</option>
            {subject.topics.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>你的问题</span>
          <textarea rows={3} value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="例如：这道分数应用题怎么列式？" />
        </label>
        <label className="field">
          <span>上传题目图片（可选）</span>
          <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => setFile(e.target.files?.[0] || null)} />
        </label>
        <ErrorState message={error} />
        <button className="btn btn-primary" type="submit" disabled={busy}>
          {busy ? 'AI 思考中…' : '开始讲解'}
        </button>
      </form>

      {busy && <Loading text="懂了鸭正在思考…" />}
      {result && (
        <div className="card result-card">
          <div className="result-head">
            <h3>讲解</h3>
            <SourceBadge source={result.source} />
          </div>
          {result.warning && <p className="warn-text">{result.warning}</p>}
          <p>{result.reply}</p>
          {result.steps?.length > 0 && (
            <ol className="steps">
              {result.steps.map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ol>
          )}
          {result.imageId && <p className="muted small">已收到题图，可在讲解中结合文字题目获得更准确分析。</p>}
        </div>
      )}
    </div>
  );
}

function SearchView({ subject }) {
  const [questionText, setQuestionText] = useState('');
  const [file, setFile] = useState(null);
  const [topicId, setTopicId] = useState('');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (!file && !questionText.trim()) {
      setError('请上传题目图片或输入题目文字');
      return;
    }
    setError('');
    setBusy(true);
    setResult(null);
    try {
      const form = new FormData();
      form.append('subjectId', subject.id);
      if (topicId) form.append('topicId', topicId);
      if (questionText.trim()) form.append('questionText', questionText.trim());
      if (file) form.append('image', file);
      const d = await api.searchQuestion(form);
      setResult(d);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="stack">
      <form className="card" onSubmit={submit}>
        <h2>拍照搜题讲解</h2>
        <p className="muted">上传题目图片，Demo 可辅以文字题目获得更准确的讲解。</p>
        <label className="field">
          <span>题目图片</span>
          <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => setFile(e.target.files?.[0] || null)} />
        </label>
        <label className="field">
          <span>题目文字（可选 · Demo 辅助）</span>
          <textarea rows={3} value={questionText} onChange={(e) => setQuestionText(e.target.value)} placeholder="例如：一个圆的半径是3厘米，求它的周长。" />
        </label>
        <ErrorState message={error} />
        <button className="btn btn-primary" type="submit" disabled={busy}>
          {busy ? '识别讲解中…' : '搜题讲解'}
        </button>
      </form>

      {busy && <Loading text="正在分析题目…" />}
      {result && (
        <div className="card result-card">
          <div className="result-head">
            <h3>解题思路</h3>
            <SourceBadge source={result.source} />
          </div>
          {result.warning && <p className="warn-text">{result.warning}</p>}
          <p>{result.reply}</p>
          {result.steps?.length > 0 && (
            <ol className="steps">
              {result.steps.map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ol>
          )}
        </div>
      )}
    </div>
  );
}

function QuizView({ subject }) {
  const [topicId, setTopicId] = useState('');
  const [questions, setQuestions] = useState(null);
  const [answers, setAnswers] = useState({});
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setQuestions(null);
    setAnswers({});
    setResult(null);
    setError('');
  }, [subject.id]);

  const start = async () => {
    setError('');
    setBusy(true);
    setResult(null);
    try {
      const d = await api.quiz(subject.id, topicId || undefined, 5);
      setQuestions(d.questions);
      setAnswers({});
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const submit = async () => {
    setError('');
    setBusy(true);
    try {
      const payload = questions.map((q) => ({ questionId: q.id, answer: answers[q.id] ?? '' }));
      const d = await api.submitQuiz({ subjectId: subject.id, answers: payload });
      setResult(d);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="stack">
      <div className="card">
        <h2>闯关练习</h2>
        <p className="muted">每次 5 道客观题，提交后即时批改并给出标准答案与解析。</p>
        <div className="inline-fields">
          <label className="field grow">
            <span>知识点</span>
            <select value={topicId} onChange={(e) => setTopicId(e.target.value)}>
              <option value="">全部知识点</option>
              {subject.topics.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </label>
          <button className="btn btn-primary" onClick={start} disabled={busy}>
            {questions ? '换一组题' : '开始闯关'}
          </button>
        </div>
        <ErrorState message={error} />
      </div>

      {busy && <Loading text="准备题目中…" />}

      {questions && !result && (
        <div className="stack">
          {questions.map((q, idx) => (
            <div className="card question-card" key={q.id}>
              <div className="question-head">
                <span className="q-index">第 {idx + 1} 题</span>
                <span className="tag">{typeLabel(q.type)}</span>
              </div>
              <p className="stem">{q.stem}</p>
              {q.type === 'single' && (
                <div className="options">
                  {q.options.map((o) => (
                    <label key={o.key} className={`option ${answers[q.id] === o.key ? 'selected' : ''}`}>
                      <input
                        type="radio"
                        name={q.id}
                        value={o.key}
                        checked={answers[q.id] === o.key}
                        onChange={() => setAnswers((a) => ({ ...a, [q.id]: o.key }))}
                      />
                      <span className="option-key">{o.key}</span>
                      <span>{o.text}</span>
                    </label>
                  ))}
                </div>
              )}
              {q.type === 'judge' && (
                <div className="options">
                  {[
                    { key: 'true', label: '对' },
                    { key: 'false', label: '错' },
                  ].map((o) => (
                    <label key={o.key} className={`option ${answers[q.id] === o.key ? 'selected' : ''}`}>
                      <input
                        type="radio"
                        name={q.id}
                        value={o.key}
                        checked={answers[q.id] === o.key}
                        onChange={() => setAnswers((a) => ({ ...a, [q.id]: o.key }))}
                      />
                      <span>{o.label}</span>
                    </label>
                  ))}
                </div>
              )}
              {(q.type === 'fill' || q.type === 'numeric') && (
                <label className="field">
                  <span>你的答案</span>
                  <input
                    value={answers[q.id] || ''}
                    onChange={(e) => setAnswers((a) => ({ ...a, [q.id]: e.target.value }))}
                    placeholder={q.type === 'numeric' ? '填写数字' : '填写答案'}
                  />
                </label>
              )}
            </div>
          ))}
          <button className="btn btn-primary btn-block" onClick={submit} disabled={busy}>
            {busy ? '批改中…' : '提交并批改'}
          </button>
        </div>
      )}

      {result && (
        <div className="stack">
          <div className="card score-card">
            <CompanionDuck size={70} mood="celebrate" />
            <div>
              <h3>
                得分 {result.score} / {result.total}
              </h3>
              <p className="muted">
                正确率 {Math.round(result.accuracy * 100)}% · 本轮获得 {result.pointsEarned} 积分
                {result.badgesUnlocked?.length > 0 && ` · 解锁勋章：${result.badgesUnlocked.map((b) => b.name).join('、')}`}
              </p>
            </div>
          </div>
          {result.results.map((r, idx) => (
            <div className={`card result-item ${r.correct ? 'ok' : 'bad'}`} key={r.questionId}>
              <div className="result-head">
                <span className="q-index">
                  第 {idx + 1} 题 {r.correct ? '✅ 正确' : '❌ 答错'}
                </span>
                <SourceBadge source={r.source} />
              </div>
              <p className="stem">{r.stem}</p>
              <p>
                你的答案：<strong>{formatAnswer(r.type, r.studentAnswer) || '（未作答）'}</strong>
              </p>
              <p>
                标准答案：<strong className="answer">{formatAnswer(r.type, r.standardAnswer)}</strong>
              </p>
              <p className="analysis">解析：{r.analysis}</p>
            </div>
          ))}
          <button className="btn btn-block" onClick={start}>
            再练一组
          </button>
        </div>
      )}
    </div>
  );
}

function typeLabel(type) {
  return { single: '单选题', judge: '判断题', fill: '填空题', numeric: '计算题' }[type] || type;
}

function WrongBookView({ subject }) {
  const [items, setItems] = useState(null);
  const [error, setError] = useState('');

  const load = () => {
    setError('');
    api
      .wrongBook(subject.id)
      .then((d) => setItems(d.items))
      .catch((e) => setError(e.message));
  };
  useEffect(load, [subject.id]);

  const master = async (qid) => {
    try {
      await api.masterWrong(qid);
      load();
    } catch (e) {
      setError(e.message);
    }
  };

  return (
    <div className="stack">
      <div className="card">
        <h2>错题本 · {subject.name}</h2>
        <p className="muted">做错的题会自动收录，复习答对或手动标记后可视为已掌握。</p>
        <ErrorState message={error} onRetry={load} />
      </div>
      {!items && <Loading />}
      {items && items.length === 0 && <EmptyState text="目前没有错题，继续保持！" />}
      {items?.map((it) => (
        <div className={`card wrong-card ${it.resolved ? 'resolved' : ''}`} key={it.questionId}>
          <div className="result-head">
            <span className="tag">{it.topicName}</span>
            <span className={`tag ${it.resolved ? 'tag-ok' : 'tag-bad'}`}>
              {it.resolved ? '已掌握' : `错 ${it.wrongCount} 次`}
            </span>
          </div>
          <p className="stem">{it.stem}</p>
          <p>
            标准答案：<strong className="answer">{formatAnswer(it.type, it.answer)}</strong>
          </p>
          <p className="analysis">解析：{it.analysis}</p>
          {!it.resolved && (
            <button className="btn btn-small" onClick={() => master(it.questionId)}>
              标记已掌握
            </button>
          )}
        </div>
      ))}
    </div>
  );
}

function ReviewView({ subject }) {
  const [plans, setPlans] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [answers, setAnswers] = useState({});
  const [results, setResults] = useState({});

  const load = () => {
    api
      .reviewPlans(subject.id)
      .then((d) => setPlans(d.plans))
      .catch((e) => setError(e.message));
  };
  useEffect(() => {
    setPlans(null);
    setError('');
    load();
  }, [subject.id]);

  const generate = async () => {
    setBusy(true);
    setError('');
    try {
      const d = await api.generateReviewPlan(subject.id);
      setPlans(d.plans);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const complete = async (taskId) => {
    const answer = answers[taskId];
    if (!answer || !String(answer).trim()) {
      setError('请先填写复习题目的答案');
      return;
    }
    try {
      const result = await api.updateTask(taskId, 'done', answer);
      setResults((prev) => ({ ...prev, [taskId]: result.correct }));
      setError('');
      load();
    } catch (e) {
      setError(e.message);
    }
  };

  const plan = plans?.find((p) => p.tasks.some((t) => t.status === 'todo')) || plans?.[0];

  return (
    <div className="stack">
      <div className="card">
        <h2>复习计划 · {subject.name}</h2>
        <p className="muted">根据错题自动生成复习任务，完成可获得积分。</p>
        <div className="inline-fields">
          <button className="btn btn-primary" onClick={generate} disabled={busy}>
            {busy ? '生成中…' : '根据错题生成 / 刷新计划'}
          </button>
        </div>
        <ErrorState message={error} onRetry={load} />
      </div>
      {!plans && <Loading />}
      {plans && plans.length === 0 && <EmptyState text="还没有复习计划，先做几道题再来生成吧。" />}
      {plan && (
        <div className="card">
          <h3>任务列表</h3>
          {plan.tasks.length === 0 && <p className="muted">当前没有未掌握的错题，太棒了！</p>}
          <ul className="task-list">
            {plan.tasks.map((t) => (
              <li key={t.id} className={`task ${t.status}`}>
                <div>
                  <span className={`tag ${t.status === 'done' ? 'tag-ok' : ''}`}>{t.status === 'done' ? '已完成' : t.topicName}</span>
                  <p className="stem small">{t.stem}</p>
                  {results[t.id] === true && <p className="ok-text small">答对了，已标记为掌握。</p>}
                  {results[t.id] === false && <p className="muted small">答错了，这道题会保留在错题本。</p>}
                  {t.status === 'done' && <p className="muted small">标准答案：{t.answer}</p>}
                </div>
                {t.status !== 'done' && (
                  <div className="inline-fields">
                    <input
                      className="small"
                      value={answers[t.id] || ''}
                      onChange={(e) => setAnswers((prev) => ({ ...prev, [t.id]: e.target.value }))}
                      placeholder="输入你的答案"
                    />
                    <button className="btn btn-small" onClick={() => complete(t.id)}>
                      提交答案
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function ProfileView({ subject }) {
  const [progress, setProgress] = useState(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const load = () => {
    api
      .progress(subject.id)
      .then(setProgress)
      .catch((e) => setError(e.message));
  };
  useEffect(() => {
    setProgress(null);
    setError('');
    load();
  }, [subject.id]);

  const clear = async () => {
    if (!window.confirm('确定要清除演示学习数据吗？账号与题库会保留。')) return;
    try {
      await api.clearData();
      setMessage('演示数据已清除，学习数据已归零。');
      load();
    } catch (e) {
      setError(e.message);
    }
  };

  return (
    <div className="stack">
      <div className="card">
        <h2>学习档案 · {subject.name}</h2>
        <ErrorState message={error} onRetry={load} />
        {message && <p className="ok-text">{message}</p>}
      </div>
      {!progress && <Loading />}
      {progress && (
        <>
          <div className="stat-grid">
            <div className="stat card">
              <span className="stat-value">{progress.practiceCount}</span>
              <span className="muted">练习次数</span>
            </div>
            <div className="stat card">
              <span className="stat-value">{Math.round(progress.accuracy * 100)}%</span>
              <span className="muted">正确率</span>
            </div>
            <div className="stat card">
              <span className="stat-value">{progress.weakTopics.length}</span>
              <span className="muted">薄弱知识点</span>
            </div>
          </div>
          <div className="card">
            <h3>薄弱知识点</h3>
            {progress.weakTopics.length === 0 ? (
              <p className="muted">暂无薄弱点（至少需要同一知识点练习 2 次）。</p>
            ) : (
              <ul className="weak-list">
                {progress.weakTopics.map((w) => (
                  <li key={w.topicId}>
                    <span>{w.topicName}</span>
                    <span className="muted">
                      正确率 {Math.round(w.accuracy * 100)}%（{w.attempts} 次）
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="card">
            <h3>学习记录</h3>
            {progress.timeline.length === 0 ? (
              <p className="muted">暂无记录。</p>
            ) : (
              <ul className="timeline">
                {progress.timeline.map((t) => (
                  <li key={t.id}>
                    <span className={`dot ${t.correct ? 'ok' : 'bad'}`} />
                    <div>
                      <div>
                        [{t.subjectName} · {t.topicName}] {t.stem.slice(0, 30)}
                        {t.stem.length > 30 ? '…' : ''}
                      </div>
                      <span className="muted small">{new Date(t.createdAt).toLocaleString()}</span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="card danger-zone">
            <h3>数据与合规</h3>
            <p className="muted">仅清除你的学习数据，账号与题库保留。</p>
            <button className="btn btn-danger" onClick={clear}>
              清除我的演示数据
            </button>
          </div>
        </>
      )}
    </div>
  );
}

function RewardsView() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .rewards()
      .then(setData)
      .catch((e) => setError(e.message));
  }, []);

  return (
    <div className="stack">
      <div className="card">
        <h2>积分与勋章</h2>
        <ErrorState message={error} />
      </div>
      {!data && <Loading />}
      {data && (
        <>
          <div className="card points-card">
            <CompanionDuck size={80} mood="celebrate" />
            <div>
              <span className="stat-value">{data.points}</span>
              <span className="muted"> 当前积分</span>
            </div>
          </div>
          <div className="badge-grid">
            {data.badges.map((b) => (
              <div className={`badge-card ${b.unlocked ? 'unlocked' : ''}`} key={b.id}>
                <div className="badge-icon">{b.unlocked ? '🏅' : '🔒'}</div>
                <strong>{b.name}</strong>
                <span className="muted small">
                  {b.unlocked ? '已解锁' : `${b.progress}/${b.threshold} 积分`}
                </span>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function WritingView() {
  const [prompt, setPrompt] = useState('');
  const [outline, setOutline] = useState('');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    setResult(null);
    try {
      const d = await api.writing({ subjectId: 'chinese', prompt, outline });
      setResult(d);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="stack">
      <form className="card" onSubmit={submit}>
        <h2>语文作文辅导</h2>
        <p className="muted">输入作文题目与提纲，获得写作提纲、点评与技巧。</p>
        <label className="field">
          <span>作文题目</span>
          <input value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder="例如：难忘的一天" />
        </label>
        <label className="field">
          <span>你的提纲（可选）</span>
          <textarea rows={3} value={outline} onChange={(e) => setOutline(e.target.value)} />
        </label>
        <ErrorState message={error} />
        <button className="btn btn-primary" type="submit" disabled={busy}>
          {busy ? '生成中…' : '获取辅导'}
        </button>
      </form>
      {result && (
        <div className="card result-card">
          <div className="result-head">
            <h3>辅导建议</h3>
            <SourceBadge source={result.source} />
          </div>
          {result.warning && <p className="warn-text">{result.warning}</p>}
          <h4>写作提纲</h4>
          <p className="pre">{result.outline}</p>
          <h4>点评</h4>
          <p>{result.comments}</p>
          <h4>技巧</h4>
          <p>{result.tips}</p>
        </div>
      )}
    </div>
  );
}

function ReadingView() {
  const [passage, setPassage] = useState('');
  const [questions, setQuestions] = useState('');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    setResult(null);
    try {
      const d = await api.reading({ subjectId: 'chinese', passage, questions });
      setResult(d);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="stack">
      <form className="card" onSubmit={submit}>
        <h2>语文阅读辅导</h2>
        <p className="muted">粘贴阅读材料与问题，获得阅读思路与参考分析。</p>
        <label className="field">
          <span>阅读材料</span>
          <textarea rows={5} value={passage} onChange={(e) => setPassage(e.target.value)} />
        </label>
        <label className="field">
          <span>问题（每行一个）</span>
          <textarea rows={3} value={questions} onChange={(e) => setQuestions(e.target.value)} />
        </label>
        <ErrorState message={error} />
        <button className="btn btn-primary" type="submit" disabled={busy}>
          {busy ? '分析中…' : '获取辅导'}
        </button>
      </form>
      {result && (
        <div className="card result-card">
          <div className="result-head">
            <h3>阅读辅导</h3>
            <SourceBadge source={result.source} />
          </div>
          {result.warning && <p className="warn-text">{result.warning}</p>}
          <h4>阅读思路</h4>
          <p>{result.approach}</p>
          {result.answers?.length > 0 && (
            <>
              <h4>各题参考</h4>
              <ul className="steps">
                {result.answers.map((a, i) => (
                  <li key={i}>
                    <strong>{a.question}</strong>
                    <div className="muted">{a.answer}</div>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}
    </div>
  );
}

function SpeakingView() {
  const [sentence, setSentence] = useState('Hello, I am a sixth grader in Shenzhen.');
  const [demo, setDemo] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [recordedUrl, setRecordedUrl] = useState('');
  const [recording, setRecording] = useState(false);
  const recorderRef = useRef(null);
  const chunksRef = useRef([]);

  const loadDemo = async () => {
    setError('');
    try {
      const d = await api.speaking({ subjectId: 'english', sentence });
      setDemo(d);
    } catch (e) {
      setError(e.message);
    }
  };
  useEffect(() => {
    loadDemo();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const startRecord = async () => {
    setError('');
    setNotice('');
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setNotice('当前浏览器不支持录音，可用文字练习朗读。');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
        setRecordedUrl(URL.createObjectURL(blob));
        stream.getTracks().forEach((t) => t.stop());
      };
      recorder.start();
      recorderRef.current = recorder;
      setRecording(true);
    } catch (e) {
      setNotice('无法访问麦克风，请检查浏览器权限设置。');
    }
  };

  const stopRecord = () => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
    setRecording(false);
  };

  return (
    <div className="stack">
      <div className="card">
        <h2>英语口语跟读</h2>
        <p className="muted">播放示范音频（占位），再录音并回放，练习发音与语感。</p>
        <label className="field">
          <span>跟读句子</span>
          <input value={sentence} onChange={(e) => setSentence(e.target.value)} />
        </label>
        <button className="btn" onClick={loadDemo}>
          重新生成示范
        </button>
        <ErrorState message={error} />
        {notice && <p className="warn-text">{notice}</p>}
      </div>
      <div className="card">
        <h3>示范音频</h3>
        {demo ? (
          <>
            <p className="muted small">占位示范音频（Demo 资源）</p>
            <audio controls src={demo.demoAudioUrl} className="audio">
              当前浏览器不支持音频播放。
            </audio>
          </>
        ) : (
          <Loading />
        )}
      </div>
      <div className="card">
        <h3>我的录音</h3>
        <div className="inline-fields">
          {!recording ? (
            <button className="btn btn-primary" onClick={startRecord}>
              开始录音
            </button>
          ) : (
            <button className="btn btn-danger" onClick={stopRecord}>
              停止录音
            </button>
          )}
          {recording && <span className="muted">录音中…</span>}
        </div>
        {recordedUrl && (
          <>
            <p className="muted small">回放你的录音：</p>
            <audio controls src={recordedUrl} className="audio" />
          </>
        )}
      </div>
    </div>
  );
}
