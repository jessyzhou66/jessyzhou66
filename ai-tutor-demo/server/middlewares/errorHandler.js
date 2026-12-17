export function requestLog(req, res, next) {
  const started = Date.now();
  res.on('finish', () => {
    const role = req.user?.role || 'anon';
    console.log(`[req] ${req.method} ${req.path} ${res.statusCode} ${Date.now() - started}ms role=${role}`);
  });
  next();
}

export function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);
  const status = err.status || 500;
  const code = err.code || 'INTERNAL_ERROR';
  if (status >= 500) {
    console.error('[error]', err.message);
  }
  res.status(status).json({
    code,
    data: null,
    error: {
      message: status >= 500 ? '服务出现异常，请稍后重试' : err.message,
      retryable: Boolean(err.retryable),
    },
  });
}

export function notFound(req, res) {
  if (req.path.startsWith('/api/')) {
    return res.status(404).json({ code: 'NOT_FOUND', data: null, error: { message: '接口不存在', retryable: false } });
  }
  res.status(404).send('Not found');
}
