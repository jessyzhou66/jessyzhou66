import { useEffect, useState } from 'react';

export function CompanionDuck({ mood = 'idle', size = 72 }) {
  const bob = mood === 'loading' ? 'duck-bob' : mood === 'celebrate' ? 'duck-celebrate' : 'duck-idle';
  return (
    <svg className={bob} width={size} height={size} viewBox="0 0 100 100" aria-label="懂了鸭陪伴形象" role="img">
      <ellipse cx="50" cy="88" rx="30" ry="6" fill="rgba(0,0,0,0.08)" />
      <circle cx="50" cy="40" r="24" fill="#ffd93b" />
      <circle cx="32" cy="30" r="12" fill="#ffe066" />
      <circle cx="44" cy="36" r="3.2" fill="#2b2b2b" />
      <circle cx="56" cy="36" r="3.2" fill="#2b2b2b" />
      <circle cx="45" cy="35" r="1" fill="#fff" />
      <circle cx="57" cy="35" r="1" fill="#fff" />
      <path d="M40 46 q10 8 20 0" stroke="#e08a00" strokeWidth="2.4" fill="none" strokeLinecap="round" />
      <ellipse cx="62" cy="42" rx="7" ry="4" fill="#ff9f1a" />
      <path d="M32 60 q18 16 36 0" fill="#ffd93b" />
    </svg>
  );
}

export function SourceBadge({ source }) {
  const map = {
    llm: { text: 'AI 生成', cls: 'badge-llm' },
    mock: { text: '演示模式', cls: 'badge-mock' },
    fallback: { text: '降级演示', cls: 'badge-fallback' },
    builtin: { text: '题库解析', cls: 'badge-builtin' },
    placeholder: { text: '占位资源', cls: 'badge-mock' },
  };
  const item = map[source] || { text: source || '未知', cls: 'badge-mock' };
  return <span className={`source-badge ${item.cls}`}>{item.text}</span>;
}

export function ErrorState({ message, onRetry }) {
  if (!message) return null;
  return (
    <div className="error-state">
      <span>⚠️ {message}</span>
      {onRetry && (
        <button className="btn btn-small" onClick={onRetry}>
          重试
        </button>
      )}
    </div>
  );
}

export function Loading({ text = '加载中…' }) {
  return (
    <div className="loading-row">
      <CompanionDuck mood="loading" size={48} />
      <span className="muted">{text}</span>
    </div>
  );
}

export function EmptyState({ text }) {
  return (
    <div className="empty-state">
      <CompanionDuck size={56} />
      <p className="muted">{text}</p>
    </div>
  );
}

const CONSENT_KEY = 'consent_v1';

export function ConsentDialog() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!localStorage.getItem(CONSENT_KEY)) setOpen(true);
  }, []);
  if (!open) return null;
  const accept = () => {
    localStorage.setItem(CONSENT_KEY, '1');
    setOpen(false);
  };
  return (
    <div className="overlay">
      <div className="dialog">
        <h3>家长授权与隐私说明</h3>
        <p>本 Demo 仅采集学习所需的最少信息（昵称、练习记录），不采集手机号、住址或人脸等个人敏感信息。</p>
        <ul>
          <li>所有数据仅保存在本地环境，不会上传到公网。</li>
          <li>家长可查看已绑定孩子的学习概况，学生数据彼此隔离。</li>
          <li>你可随时在“学习档案”中一键清除演示数据。</li>
        </ul>
        <p className="muted">继续使用即表示家长已知悉并同意上述说明。</p>
        <button className="btn btn-primary btn-block" onClick={accept}>
          我已知悉，开始使用
        </button>
      </div>
    </div>
  );
}
