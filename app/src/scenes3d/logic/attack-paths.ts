/** Logic thuần cho cảnh `attack-paths`: đường đi của dữ liệu độc hại và điểm chặn của từng lớp phòng thủ. */

export type AttackMode = 'injection' | 'xss' | 'csrf' | 'api';
export type InjectVector = 'path' | 'sql' | 'cmd';
export type XssSink = 'innerHTML' | 'href';
export type CsrfReqKind = 'form-post' | 'json-post';
export type SameSiteOpt = 'none' | 'lax';
export type ApiFlaw = 'mass-assign' | 'bola' | 'no-limit';

export type Station = 'attacker' | 'browser' | 'gateway' | 'api' | 'interpreter' | 'victim';
export type PayloadKind = 'bad' | 'safe' | 'blocked' | 'preflight';
export type Tone = 'court' | 'mark' | 'red';

export type AttackHop = {
  from: Station;
  to: Station;
  route: string;
  reverse?: boolean;
  payload: PayloadKind;
  label: string;
  say: string;
  tone: Tone;
};

export type AttackState = {
  mode: AttackMode;
  vector: InjectVector;
  separate: boolean;
  allowlist: boolean;
  sink: XssSink;
  encode: boolean;
  csp: boolean;
  reqKind: CsrfReqKind;
  samesite: SameSiteOpt;
  csrfGuard: boolean;
  flaw: ApiFlaw;
  dtoStrict: boolean;
  flows: boolean;
  pos: number;
};

const MODES: AttackMode[] = ['injection', 'xss', 'csrf', 'api'];
const VECTORS: InjectVector[] = ['path', 'sql', 'cmd'];
const SINKS: XssSink[] = ['innerHTML', 'href'];
const RKIND: CsrfReqKind[] = ['form-post', 'json-post'];
const SAMESITE: SameSiteOpt[] = ['none', 'lax'];
const FLAWS: ApiFlaw[] = ['mass-assign', 'bola', 'no-limit'];

const pick = <T extends string>(v: unknown, list: readonly T[], fb: T): T =>
  typeof v === 'string' && (list as readonly string[]).includes(v) ? (v as T) : fb;

export function init(props: Record<string, unknown> = {}): AttackState {
  return {
    mode: pick(props.mode, MODES, 'injection'),
    vector: pick(props.vector, VECTORS, 'path'),
    separate: props.separate === true,
    allowlist: props.allowlist === true,
    sink: pick(props.sink, SINKS, 'innerHTML'),
    encode: props.encode === true,
    csp: props.csp === true,
    reqKind: pick(props.reqKind, RKIND, 'form-post'),
    samesite: pick(props.samesite, SAMESITE, 'none'),
    csrfGuard: props.csrfGuard === true,
    flaw: pick(props.flaw, FLAWS, 'mass-assign'),
    dtoStrict: props.dtoStrict === true,
    flows: props.flows !== false,
    pos: typeof props.pos === 'number' && props.pos >= 0 ? Math.floor(props.pos) : 0,
  };
}

export function hops(s: AttackState): AttackHop[] {
  if (s.mode === 'injection') return injectionHops(s);
  if (s.mode === 'xss') return xssHops(s);
  if (s.mode === 'csrf') return csrfHops(s);
  return apiHops(s);
}

function injectionHops(s: AttackState): AttackHop[] {
  const sample: Record<InjectVector, { label: string; desc: string; sepLabel: string; breach: string }> = {
    path: {
      label: '../13/thang-12.csv',
      desc: 'Chủ sân 12 gửi tên file chứa ../ để trỏ sang thư mục báo cáo của chủ sân 13.',
      sepLabel: 'os.OpenInRoot chặn',
      breach: 'filepath.Join rút gọn đường dẫn sang /srv/reports/13 và trả báo cáo của người khác.',
    },
    sql: {
      label: "' OR 1=1 --",
      desc: 'Đầu vào chứa dấu nháy đơn được nối thẳng vào chuỗi câu truy vấn SQL.',
      sepLabel: 'Tham số ? giữ nguyên chữ',
      breach: 'Database đọc phần nối thêm thành điều kiện SQL và trả dữ liệu ngoài ý muốn.',
    },
    cmd: {
      label: '-o /tmp/x ; id',
      desc: 'Tên file đưa vào shell hoặc bắt đầu bằng dấu gạch ngang làm tùy chọn lệnh.',
      sepLabel: 'exec.Command + -- chặn',
      breach: 'Shell hiểu chuỗi dữ liệu thành lệnh hệ điều hành và thực thi ngay trên máy chủ.',
    },
  };
  const v = sample[s.vector];

  const out: AttackHop[] = [
    {
      from: 'attacker',
      to: 'gateway',
      route: 'atk-gw',
      payload: 'bad',
      label: v.label,
      tone: 'mark',
      say: v.desc,
    },
    {
      from: 'gateway',
      to: 'api',
      route: 'gw-api',
      payload: 'bad',
      label: 'request hợp lệ HTTP',
      tone: 'mark',
      say: 'Cổng mạng thấy HTTP đúng chuẩn và người gửi đã đăng nhập, nên cho đi vào API.',
    },
  ];

  if (s.allowlist) {
    out.push({
      from: 'api',
      to: 'gateway',
      route: 'gw-api',
      reverse: true,
      payload: 'blocked',
      label: 'từ chối ngoài danh sách',
      tone: 'court',
      say: 'Danh sách cho phép tại API phát hiện ký tự/tên lạ và chặn sớm trước khi chạm bộ thông dịch.',
    });
    return out;
  }

  if (s.separate) {
    out.push({
      from: 'api',
      to: 'interpreter',
      route: 'api-interp',
      payload: 'safe',
      label: v.sepLabel,
      tone: 'court',
      say: `${v.sepLabel}: dữ liệu được tách khỏi cấu trúc lệnh nên bộ thông dịch không bao giờ chạy nó thành lệnh.`,
    });
    return out;
  }

  out.push(
    {
      from: 'api',
      to: 'interpreter',
      route: 'api-interp',
      payload: 'bad',
      label: 'nối thẳng vào lệnh',
      tone: 'red',
      say: 'API ghép chuỗi trực tiếp rồi chuyển sang bộ thông dịch mà không tách dữ liệu khỏi lệnh.',
    },
    {
      from: 'interpreter',
      to: 'victim',
      route: 'interp-victim',
      payload: 'bad',
      label: 'rò rỉ dữ liệu',
      tone: 'red',
      say: v.breach,
    },
  );
  return out;
}

function xssHops(s: AttackState): AttackHop[] {
  const isHref = s.sink === 'href';
  const payloadLabel = isHref ? 'href="javascript:..."' : '<img onerror=...>';
  const out: AttackHop[] = [
    {
      from: 'attacker',
      to: 'browser',
      route: 'atk-browser',
      payload: 'bad',
      label: payloadLabel,
      tone: 'mark',
      say: isHref
        ? 'Kẻ gian đặt đường dẫn bắt đầu bằng javascript: vào ô website của đánh giá sân.'
        : 'Đánh giá chứa thẻ ảnh hỏng kèm thuộc tính onerror đi qua database rồi tới trình duyệt chủ sân.',
    },
  ];

  if (s.encode) {
    out.push({
      from: 'attacker',
      to: 'browser',
      route: 'atk-browser',
      payload: 'safe',
      label: isHref ? 'chỉ nhận http/https' : 'mã hóa thành chữ thường',
      tone: 'court',
      say: isHref
        ? 'Server phân tích URL và chỉ cho phép scheme http: hoặc https:. Link javascript: bị loại bỏ.'
        : 'Mã hóa đầu ra theo ngữ cảnh biến thẻ HTML thành chữ thường vô hại ngay khi in.',
    });
    return out;
  }

  if (s.csp && !isHref) {
    out.push({
      from: 'attacker',
      to: 'browser',
      route: 'atk-browser',
      payload: 'blocked',
      label: "CSP chặn onerror",
      tone: 'court',
      say: "Thẻ HTML vẫn bị chèn vì thiếu mã hóa đầu ra, nhưng CSP script-src 'self' chặn script nội tuyến chạy.",
    });
    return out;
  }

  if (s.csp && isHref) {
    out.push({
      from: 'attacker',
      to: 'browser',
      route: 'atk-browser',
      payload: 'blocked',
      label: 'CSP chặn javascript:',
      tone: 'court',
      say: "Mã hóa HTML không chặn được javascript:, nhưng CSP script-src 'self' làm lớp dự phòng chặn chạy inline.",
    });
    return out;
  }

  out.push({
    from: 'browser',
    to: 'victim',
    route: 'browser-victim',
    payload: 'bad',
    label: 'script chạy dưới phiên chủ sân',
    tone: 'red',
    say: 'Trình duyệt hiểu dữ liệu là code và chạy ngay trên origin của app. Script gửi request dưới phiên chủ sân.',
  });
  return out;
}

function csrfHops(s: AttackState): AttackHop[] {
  const out: AttackHop[] = [
    {
      from: 'attacker',
      to: 'browser',
      route: 'atk-browser',
      payload: 'bad',
      label: 'trang-la.example gửi POST',
      tone: 'mark',
      say: 'Nạn nhân đang đăng nhập Sân Tập và mở trang lạ. Trang lạ tự gửi yêu cầu hủy đơn #41.',
    },
  ];

  if (s.reqKind === 'json-post') {
    out.push(
      {
        from: 'browser',
        to: 'gateway',
        route: 'browser-gw',
        payload: 'preflight',
        label: 'OPTIONS preflight',
        tone: 'mark',
        say: 'Content-Type: application/json không phải request đơn giản, nên trình duyệt gửi OPTIONS hỏi trước.',
      },
      {
        from: 'gateway',
        to: 'browser',
        route: 'browser-gw',
        reverse: true,
        payload: 'blocked',
        label: 'Origin lạ bị từ chối',
        tone: 'court',
        say: 'Server không trả Allow-Origin cho trang-la.example. Request hủy đơn thật không bao giờ được gửi đi.',
      },
    );
    return out;
  }

  // form-post (simple request -> skips preflight!)
  if (s.samesite === 'lax') {
    out.push({
      from: 'browser',
      to: 'gateway',
      route: 'browser-gw',
      payload: 'blocked',
      label: 'SameSite=Lax giữ cookie lại',
      tone: 'court',
      say: 'Trình duyệt vẫn gửi POST dạng form nhưng giữ cookie phiên ở lại vì khác site. Server trả 401.',
    });
    return out;
  }

  if (s.csrfGuard) {
    out.push(
      {
        from: 'browser',
        to: 'gateway',
        route: 'browser-gw',
        payload: 'bad',
        label: 'Sec-Fetch-Site: cross-site',
        tone: 'mark',
        say: 'Cookie đi kèm vì SameSite=None, nhưng trình duyệt tự gắn Sec-Fetch-Site: cross-site.',
      },
      {
        from: 'gateway',
        to: 'browser',
        route: 'browser-gw',
        reverse: true,
        payload: 'blocked',
        label: 'CrossOriginProtection 403',
        tone: 'court',
        say: 'Cổng kiểm nguồn gốc và token CSRF từ chối request ghi từ site lạ với mã 403 trước khi chạm API.',
      },
    );
    return out;
  }

  out.push(
    {
      from: 'browser',
      to: 'gateway',
      route: 'browser-gw',
      payload: 'bad',
      label: 'POST form kèm cookie',
      tone: 'red',
      say: 'Form POST bỏ qua preflight. Với SameSite=None, trình duyệt tự đính cookie phiên đi thẳng tới server.',
    },
    {
      from: 'gateway',
      to: 'api',
      route: 'gw-api',
      payload: 'bad',
      label: 'server hủy đơn #41',
      tone: 'red',
      say: 'API xử lý và hủy đơn xong. Lúc đó trình duyệt mới báo đỏ CORS để chặn đọc trả lời, nhưng đơn đã mất.',
    },
    {
      from: 'api',
      to: 'victim',
      route: 'api-victim',
      payload: 'bad',
      label: 'CORS chỉ chặn đọc, không chặn ghi',
      tone: 'red',
      say: 'Đơn #41 đã bị hủy dù console hiện lỗi CORS. CORS không chống được CSRF.',
    },
  );
  return out;
}

function apiHops(s: AttackState): AttackHop[] {
  const meta: Record<ApiFlaw, { req: string; block: string; breach: string }> = {
    'mass-assign': {
      req: 'PATCH {"note":"trễ","priceVnd":1000}',
      block: 'DTO + DisallowUnknownFields từ chối 400',
      breach: 'Server giải mã thẳng body vào struct lưu DB: đơn 250.000đ bị sửa xuống còn 1.000đ.',
    },
    bola: {
      req: 'GET /bookings/42 (đơn người khác)',
      block: 'Truy vấn kiểm owner_id từ phiên -> 404',
      breach: 'API chỉ kiểm đã đăng nhập mà không kiểm chủ đơn, trả sạch thông tin đơn của khách khác.',
    },
    'no-limit': {
      req: 'GET /bookings?limit=1000000',
      block: 'Trần cỡ body và limit<=50 tại API',
      breach: 'Không có trần phía server, một request kéo cả bảng dữ liệu làm cạn RAM và chậm toàn hệ thống.',
    },
  };
  const m = meta[s.flaw];
  const out: AttackHop[] = [
    {
      from: 'attacker',
      to: 'gateway',
      route: 'atk-gw',
      payload: 'bad',
      label: m.req,
      tone: 'mark',
      say: `Người dùng đã đăng nhập hợp lệ gửi ${m.req}.`,
    },
    {
      from: 'gateway',
      to: 'api',
      route: 'gw-api',
      payload: 'bad',
      label: 'token hợp lệ đi vào API',
      tone: 'mark',
      say: 'Request có token thật nên đi qua cổng xác thực và tới thẳng handler API.',
    },
  ];

  if (s.dtoStrict) {
    out.push({
      from: 'api',
      to: 'gateway',
      route: 'gw-api',
      reverse: true,
      payload: 'blocked',
      label: m.block,
      tone: 'court',
      say: `${m.block}. Dữ liệu sân và tài nguyên server được bảo vệ ngay tại lớp API.`,
    });
    return out;
  }

  out.push({
    from: 'api',
    to: 'victim',
    route: 'api-victim',
    payload: 'bad',
    label: 'thay đổi/lộ dữ liệu',
    tone: 'red',
    say: m.breach,
  });
  return out;
}

export function step(s: AttackState): AttackState {
  const total = hops(s).length;
  return { ...s, pos: s.pos >= total ? 0 : s.pos + 1 };
}

export function isSettled(s: AttackState): boolean {
  return s.pos >= hops(s).length;
}

export type GateStatus = {
  cspUp: boolean;
  originUp: boolean;
  dtoUp: boolean;
  paramUp: boolean;
  breached: boolean;
  stoppedAt: string | null;
};

export function gatesOf(s: AttackState): GateStatus {
  const list = hops(s);
  const done = s.pos >= list.length && list.length > 0;
  const last = done ? list[list.length - 1] : null;
  const breached = last?.tone === 'red';

  const cspUp = s.mode === 'xss' && (s.encode || s.csp);
  const originUp = s.mode === 'csrf' && (s.reqKind === 'json-post' || s.samesite === 'lax' || s.csrfGuard);
  const dtoUp = (s.mode === 'api' && s.dtoStrict) || (s.mode === 'injection' && s.allowlist);
  const paramUp = s.mode === 'injection' && s.separate;

  let stoppedAt: string | null = null;
  if (done && !breached) {
    if (s.mode === 'injection') stoppedAt = s.allowlist ? 'Danh sách cho phép (API)' : 'Tách dữ liệu khỏi lệnh';
    else if (s.mode === 'xss') stoppedAt = s.encode ? 'Mã hóa đầu ra / kiểm URL' : 'Chính sách CSP';
    else if (s.mode === 'csrf') stoppedAt = s.reqKind === 'json-post' ? 'CORS Preflight' : s.samesite === 'lax' ? 'Cookie SameSite=Lax' : 'Kiểm Origin & CSRF';
    else stoppedAt = 'DTO chặt & kiểm chủ đơn';
  }

  return { cspUp, originUp, dtoUp, paramUp, breached, stoppedAt };
}

export function statusOf(s: AttackState): { text: string; tone: Tone; counters: { label: string; value: string; tone?: Tone }[] } {
  const list = hops(s);
  const g = gatesOf(s);
  const done = s.pos >= list.length && list.length > 0;

  const counters: { label: string; value: string; tone?: Tone }[] = [
    { label: 'Chặng', value: `${Math.min(s.pos, list.length)}/${list.length}` },
    {
      label: 'Kết quả',
      value: !done ? 'Đang đi' : g.breached ? 'Lọt qua đích' : `Chặn: ${g.stoppedAt}`,
      tone: !done ? 'mark' : g.breached ? 'red' : 'court',
    },
  ];

  if (s.pos === 0) {
    const intro: Record<AttackMode, string> = {
      injection: 'Bấm Chạy để xem dữ liệu chứa ../ hoặc SQL đi tới bộ thông dịch, rồi bật chốt tách lệnh để chặn.',
      xss: 'Bấm Chạy để xem đánh giá độc hại đi vào trình duyệt, rồi bật Mã hóa đầu ra hoặc CSP để so.',
      csrf: 'Bấm Chạy để thấy POST dạng form vẫn hủy đơn dù console đỏ lỗi CORS, rồi bật SameSite hoặc kiểm Origin.',
      api: 'Bấm Chạy để thấy khách tự sửa giá đơn qua PATCH, rồi bật DTO chặt và kiểm chủ đơn.',
    };
    return { text: intro[s.mode], tone: 'mark', counters };
  }

  const cur = list[Math.min(s.pos, list.length) - 1];
  return { text: cur.say, tone: cur.tone, counters };
}
