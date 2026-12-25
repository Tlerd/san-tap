export class ApiError extends Error {
  constructor(kind, message, status) {
    super(message);
    this.kind = kind;
    this.status = status;
  }
}

export function createApi({ fetch, schedule, timeoutMs }) {
  return async function api(path, { method = 'GET', body } = {}) {
    // Bản ngây thơ: không hạn chờ, không xem status.
    const res = await fetch(path, { method, body: JSON.stringify(body) });
    return res.json();
  };
}
