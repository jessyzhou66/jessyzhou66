const BASE = '/api';

async function request(path, { method = 'GET', body, isForm = false } = {}) {
  const options = { method, credentials: 'same-origin', headers: {} };
  if (body !== undefined) {
    if (isForm) {
      options.body = body;
    } else {
      options.headers['Content-Type'] = 'application/json';
      options.body = JSON.stringify(body);
    }
  }
  let res;
  try {
    res = await fetch(BASE + path, options);
  } catch (err) {
    throw new Error('网络异常，请检查本地服务是否已启动');
  }
  let json;
  try {
    json = await res.json();
  } catch {
    throw new Error('服务返回格式异常');
  }
  if (!res.ok || json.code !== 0) {
    const message = json?.error?.message || `请求失败（${res.status}）`;
    const error = new Error(message);
    error.code = json?.code;
    error.status = res.status;
    throw error;
  }
  return json.data;
}

export const api = {
  login: (username, password) => request('/auth/login', { method: 'POST', body: { username, password } }),
  logout: () => request('/auth/logout', { method: 'POST' }),
  me: () => request('/auth/me'),
  subjects: () => request('/subjects'),
  ask: (form) => request('/tutor/ask', { method: 'POST', body: form, isForm: true }),
  searchQuestion: (form) => request('/tutor/search-question', { method: 'POST', body: form, isForm: true }),
  writing: (body) => request('/tutor/writing', { method: 'POST', body }),
  reading: (body) => request('/tutor/reading', { method: 'POST', body }),
  speaking: (body) => request('/tutor/speaking', { method: 'POST', body }),
  quiz: (subjectId, topicId, count = 5) => {
    const params = new URLSearchParams({ subjectId, count: String(count) });
    if (topicId) params.set('topicId', topicId);
    return request(`/quiz?${params.toString()}`);
  },
  submitQuiz: (body) => request('/quiz/submit', { method: 'POST', body }),
  wrongBook: (subjectId) => request(`/wrong-book${subjectId ? `?subjectId=${subjectId}` : ''}`),
  masterWrong: (questionId) => request(`/wrong-book/${questionId}/master`, { method: 'POST', body: {} }),
  reviewPlans: (subjectId) => request(`/review-plan${subjectId ? `?subjectId=${subjectId}` : ''}`),
  generateReviewPlan: (subjectId) => request('/review-plan', { method: 'POST', body: { subjectId } }),
  updateTask: (taskId, status, answer) =>
    request(`/review-plan/tasks/${taskId}`, { method: 'PATCH', body: { status, answer } }),
  progress: (subjectId) => request(`/progress${subjectId ? `?subjectId=${subjectId}` : ''}`),
  parentOverview: () => request('/parent/overview'),
  parentWeekly: (week) => request(`/parent/weekly-report${week ? `?week=${week}` : ''}`),
  rewards: () => request('/rewards'),
  clearData: () => request('/data/clear', { method: 'POST', body: { confirm: 'CLEAR' } }),
  health: () => request('/health'),
};
