/** A cut of the Fetch standard for one `fetch()` call to https://api.santap.vn. */
export const API = 'https://api.santap.vn';
export const PAGES = { same: 'https://api.santap.vn', site: 'https://santap.vn', evil: 'https://trang-la.example' } as const;
export type Req = {
  page: keyof typeof PAGES;
  method: 'GET' | 'POST' | 'PUT' | 'DELETE';
  header: 'none' | 'form' | 'json' | 'auth';
  credentials: boolean;
  /** 'app' means the exact value https://santap.vn */
  allowOrigin: 'none' | 'star' | 'app';
  allowCredentials: boolean;
  allowMethod: boolean;
  allowHeader: boolean;
  sameSite: 'strict' | 'lax' | 'none';
};
export type Result = { preflight: boolean; sent: boolean; readable: boolean; cookie: boolean; why: string };

export function evaluate(r: Req): Result {
  if (r.page === 'same') return { preflight: false, sent: true, readable: true, cookie: true, why: 'Cùng origin: CORS không áp dụng. Cookie đi theo, script đọc được trả lời.' };
  const needsMethod = r.method === 'PUT' || r.method === 'DELETE';
  const needsHeader = r.header === 'json' || r.header === 'auth';
  const preflight = needsMethod || needsHeader;
  const originOk = (r.allowOrigin === 'star' && !r.credentials) || (r.allowOrigin === 'app' && r.page === 'site');
  const credOk = !r.credentials || r.allowCredentials;
  const cookie = r.credentials && (r.page === 'site' || r.sameSite === 'none');
  const originWhy = !originOk
    ? r.allowOrigin === 'none'
      ? 'server không trả Access-Control-Allow-Origin'
      : r.allowOrigin === 'star'
        ? 'gửi kèm cookie thì không được dùng dấu *'
        : 'Allow-Origin không trùng origin của trang'
    : 'thiếu Access-Control-Allow-Credentials: true';

  if (preflight) {
    const why = !originOk || !credOk ? originWhy : needsMethod && !r.allowMethod ? 'Allow-Methods không có method này' : needsHeader && !r.allowHeader ? 'Allow-Headers không có header này' : '';
    if (why) return { preflight, sent: false, readable: false, cookie: false, why: `Trình duyệt hỏi trước bằng OPTIONS (preflight, không kèm cookie) và bị trượt: ${why}. Request thật không được gửi.` };
  }
  const readable = originOk && credOk;
  const lead = preflight ? 'Preflight qua, request thật được gửi.' : 'Request đơn giản: gửi thẳng tới server, không hỏi trước.';
  const tail = readable
    ? 'Script đọc được trả lời.'
    : `Server đã nhận và xử lý, chỉ script không đọc được trả lời vì ${originWhy}. ${r.method === 'GET' ? '' : 'Việc ghi vẫn xảy ra, nên CORS không chặn được CSRF.'}`;
  return { preflight, sent: true, readable, cookie, why: `${lead} ${tail}` };
}
