export class ApiError extends Error {
  constructor(status, code, message, retryable = false) {
    super(message);
    this.status = status;
    this.code = code;
    this.retryable = retryable;
  }
}

export function ok(res, data, status = 200) {
  return res.status(status).json({ code: 0, data, error: null });
}

export function fail(res, status, code, message, retryable = false) {
  return res.status(status).json({ code, data: null, error: { message, retryable } });
}

export function asyncHandler(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}
