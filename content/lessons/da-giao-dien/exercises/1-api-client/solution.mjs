export class ApiError extends Error {
  constructor(kind, message, status) {
    super(message);
    this.kind = kind;
    this.status = status;
  }
}

export function createApi({ fetch, schedule, timeoutMs }) {
  return async function api(path, { method = 'GET', body } = {}) {
    const controller = new AbortController();
    const cancel = schedule(() => controller.abort(), timeoutMs);
    const lost = (kind, message) =>
      controller.signal.aborted ? new ApiError('timeout', 'Quá hạn chờ') : new ApiError(kind, message);
    try {
      let res;
      try {
        res = await fetch(path, {
          method,
          signal: controller.signal,
          headers: body === undefined ? {} : { 'content-type': 'application/json' },
          body: body === undefined ? undefined : JSON.stringify(body),
        });
      } catch {
        throw lost('network', 'Không kết nối được');
      }
      if (res.status === 204) return undefined;
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        const message = typeof data?.message === 'string' ? data.message : 'Có lỗi, hãy thử lại';
        throw new ApiError('http', message, res.status);
      }
      try {
        return await res.json();
      } catch {
        throw lost('parse', 'Trả lời không đọc được');
      }
    } finally {
      cancel();
    }
  };
}
