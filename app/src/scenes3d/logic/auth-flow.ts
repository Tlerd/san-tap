/** Ai gửi gì cho ai trong đăng nhập, cấp token và phân quyền. */

export type Mode = 'password' | 'mfa' | 'oauth' | 'refresh' | 'role';
export type Actor = 'user' | 'app' | 'auth' | 'api' | 'thief';
export type Item = 'password' | 'otp' | 'code' | 'access' | 'refresh' | 'session' | 'request' | 'deny' | 'data';
export type Factor = 'none' | 'totp' | 'passkey';
export type Who = 'guest' | 'staff' | 'other';
export type Act = 'view' | 'confirm' | 'refund';
export type S = {
  mode: Mode;
  /** Kiểu tấn công đang thử, 'none' là đi bình thường. */
  attack: string;
  /** Chốt chặn đang bật. */
  guard: boolean;
  factor: Factor;
  who: Who;
  act: Act;
  pos: number;
};
export type Msg = { from: Actor; to: Actor; item: Item; say: string; tone: 'mark' | 'court' | 'red' };

export const ATTACKS: Record<Mode, string[]> = {
  password: ['none', 'idor'],
  mfa: ['none', 'leaked', 'phish'],
  oauth: ['none', 'code', 'aud'],
  refresh: ['none', 'stolen'],
  role: ['none'],
};

/** Luật ví dụ: khách chỉ xem đơn của mình, nhân viên xem và xác nhận đơn của cụm mình, không ai trong hai vai được hoàn tiền. */
export function allowed(who: Who, act: Act): boolean {
  if (who === 'guest') return act === 'view';
  if (who === 'staff') return act !== 'refund';
  return false;
}
/** Chỉ kiểm vai "staff" hay không, quên hỏi đơn nào và việc gì. */
export const roleOnly = (who: Who, act: Act): boolean => who !== 'guest' || act === 'view';

export function messages(s: S): Msg[] {
  const out: Msg[] = [];
  const m = (from: Actor, to: Actor, item: Item, say: string, tone: Msg['tone'] = 'mark') => out.push({ from, to, item, say, tone });

  if (s.mode === 'password') {
    m('user', 'app', 'password', 'Bình gõ số điện thoại và mật khẩu.');
    m('app', 'auth', 'password', 'App gửi qua HTTPS. Server băm mật khẩu rồi so với bản băm đã lưu, không lưu chữ thường.');
    m('auth', 'app', 'session', 'Đúng. Server tạo mã phiên ngẫu nhiên và đặt vào cookie HttpOnly.', 'court');
    m('app', 'api', 'session', 'Bình xem đơn của mình. Trình duyệt tự gửi cookie kèm theo.');
    m('api', 'app', 'data', 'Server tra mã phiên, biết đây là Bình, trả đơn của Bình.', 'court');
    if (s.attack === 'idor') {
      m('app', 'api', 'request', 'Bình đổi số trong đường dẫn thành số đơn của An rồi bấm huỷ.', 'red');
      if (s.guard) m('api', 'app', 'deny', 'Câu UPDATE có thêm "created_by = Bình". Không dòng nào khớp, trả 404.', 'court');
      else m('api', 'app', 'data', 'Server chỉ kiểm "đã đăng nhập". Đơn của An bị huỷ: đây là lỗi IDOR.', 'red');
    }
  } else if (s.mode === 'mfa') {
    const relay = s.attack === 'phish';
    const who: Actor = s.attack === 'leaked' ? 'thief' : 'user';
    if (s.attack === 'none') {
      m('user', 'auth', 'password', 'Người dùng gửi mật khẩu.');
      if (s.factor === 'totp') {
        m('auth', 'user', 'request', 'Server hỏi thêm mã 6 số trong app authenticator.');
        m('user', 'auth', 'otp', 'Mã đổi mỗi 30 giây, dùng một lần.');
      }
      if (s.factor === 'passkey') {
        m('auth', 'user', 'request', 'Server gửi một số ngẫu nhiên dùng một lần (challenge).');
        m('user', 'auth', 'otp', 'Điện thoại ký số đó bằng khoá riêng, sau khi chạm vân tay. Khoá riêng không rời máy.');
      }
      m('auth', 'user', 'session', 'Khớp. Cấp mã phiên mới.', 'court');
    } else if (who === 'thief') {
      m('thief', 'auth', 'password', 'Kẻ gian thử đúng mật khẩu đã lộ từ một trang khác.', 'red');
      if (s.factor === 'none') m('auth', 'thief', 'session', 'Không có yếu tố thứ hai. Kẻ gian vào được tài khoản.', 'red');
      else m('auth', 'thief', 'deny', s.factor === 'totp' ? 'Server đòi mã 6 số. Kẻ gian không có điện thoại, bị chặn.' : 'Server đòi chữ ký passkey. Kẻ gian không có khoá riêng, bị chặn.', 'court');
    } else if (relay) {
      m('user', 'thief', 'password', 'Người dùng bấm link giả và gõ mật khẩu vào trang của kẻ gian.', 'red');
      m('thief', 'auth', 'password', 'Trang giả chuyển ngay mật khẩu sang server thật.', 'red');
      if (s.factor === 'totp') {
        m('user', 'thief', 'otp', 'Trang giả hỏi mã 6 số, người dùng gõ vào.', 'red');
        m('thief', 'auth', 'otp', 'Kẻ gian chuyển mã đi trong vòng 30 giây.', 'red');
        m('auth', 'thief', 'session', 'Mã đúng. Kẻ gian có phiên đăng nhập: TOTP không chống được lừa đảo.', 'red');
      } else if (s.factor === 'passkey') {
        m('user', 'thief', 'deny', 'Passkey gắn với tên miền thật. Trình duyệt không cho dùng nó ở trang giả.', 'court');
        m('auth', 'thief', 'deny', 'Kẻ gian chỉ có mật khẩu, không có chữ ký. Bị chặn.', 'court');
      } else m('auth', 'thief', 'session', 'Chỉ cần mật khẩu, nên kẻ gian vào được.', 'red');
    }
  } else if (s.mode === 'oauth') {
    if (s.attack === 'aud') {
      m('thief', 'app', 'access', 'Kẻ gian đưa một token thật của nạn nhân, nhưng Google cấp nó cho một app khác.', 'red');
      if (s.guard) m('app', 'thief', 'deny', 'Server kiểm "aud": token không cấp cho app này. Từ chối.', 'court');
      else {
        m('app', 'auth', 'access', 'Server hỏi Google: token thật không? Google đáp: thật.');
        m('app', 'thief', 'session', 'Server không hỏi token cấp cho ai, nên đăng nhập kẻ gian thành nạn nhân.', 'red');
      }
    } else {
      m('user', 'app', 'request', 'Lan bấm "Đăng nhập bằng Google".');
      m('app', 'auth', 'request', s.guard ? 'App chuyển Lan sang Google, kèm state và mã băm của một bí mật (PKCE).' : 'App chuyển Lan sang Google, chỉ kèm state.');
      m('user', 'auth', 'password', 'Lan đăng nhập ở Google và đồng ý. App không thấy mật khẩu.');
      m('auth', 'app', 'code', 'Google trả về một code dùng một lần, đi qua địa chỉ trang.');
      if (s.attack === 'code') {
        m('app', 'thief', 'code', 'Kẻ gian chép được code từ địa chỉ đó.', 'red');
        m('thief', 'auth', 'code', 'Kẻ gian đem code đi đổi token trước.', 'red');
        if (s.guard) {
          m('auth', 'thief', 'deny', 'Google đòi bí mật gốc của PKCE. Kẻ gian không có, bị từ chối.', 'court');
        } else m('auth', 'thief', 'access', 'Không có PKCE, app chạy trên máy người dùng không giữ được bí mật. Kẻ gian nhận token.', 'red');
      }
      if (s.attack !== 'code' || s.guard) {
        m('app', 'auth', 'code', s.guard ? 'App gửi code và bí mật gốc thẳng tới Google.' : 'App gửi code thẳng tới Google.');
        m('auth', 'app', 'access', 'Google trả ID token (ai đăng nhập) và access token (gọi API).', 'court');
        m('app', 'api', 'access', 'App gọi API bằng access token.');
        m('api', 'app', 'data', 'API trả dữ liệu trong phạm vi Lan đã đồng ý.', 'court');
      }
    }
  } else if (s.mode === 'refresh') {
    m('auth', 'app', 'access', 'Đăng nhập xong: access token sống 15 phút.');
    m('auth', 'app', 'refresh', 'Kèm refresh token R1 sống lâu, ghi vào database.');
    m('app', 'api', 'access', 'API chỉ kiểm chữ ký và hạn, không tra database.');
    m('api', 'app', 'data', 'Hợp lệ, trả dữ liệu.', 'court');
    if (s.attack === 'stolen') m('app', 'thief', 'refresh', 'Máy bị cài mã độc: kẻ gian chép được R1.', 'red');
    m('api', 'app', 'deny', '15 phút sau access token hết hạn, API trả 401.');
    m('app', 'auth', 'refresh', s.guard ? 'App dùng R1 xin token mới.' : 'App dùng R1 xin access token mới.');
    m('auth', 'app', 'refresh', s.guard ? 'Server cấp R2 và huỷ R1 (xoay vòng).' : 'Server cấp access token mới. R1 vẫn còn giá trị.', 'court');
    if (s.attack === 'stolen') {
      m('thief', 'auth', 'refresh', 'Kẻ gian đem R1 đã chép tới xin token.', 'red');
      if (s.guard) {
        m('auth', 'thief', 'deny', 'R1 đã dùng rồi mà quay lại: server báo động, huỷ cả chuỗi token.', 'court');
        m('auth', 'app', 'deny', 'R2 cũng bị huỷ. Người dùng thật phải đăng nhập lại.');
      } else m('auth', 'thief', 'access', 'Server không biết R1 bị chép. Kẻ gian cứ lấy token mới mãi.', 'red');
    }
  } else {
    const names: Record<Who, string> = { guest: 'Khách', staff: 'Nhân viên của cụm này', other: 'Nhân viên cụm khác' };
    const acts: Record<Act, string> = { view: 'xem đơn', confirm: 'xác nhận đơn', refund: 'hoàn tiền đơn' };
    const okay = s.guard ? allowed(s.who, s.act) : roleOnly(s.who, s.act);
    const right = allowed(s.who, s.act);
    m('user', 'app', 'request', `${names[s.who]} bấm "${acts[s.act]}" trên đơn của cụm sân A.`);
    m('app', 'api', 'session', 'App gửi yêu cầu kèm phiên đăng nhập. Xác thực xong: server biết bạn là ai.');
    if (okay)
      m('api', 'app', 'data', right
        ? 'Được phép: vai, đơn và việc đều khớp.'
        : s.who === 'other' ? 'Server chỉ kiểm vai "staff". Người cụm khác đụng được đơn này: lỗi mức đối tượng.' : 'Server chỉ kiểm vai "staff". Nhân viên tự hoàn tiền được: lỗi mức chức năng.', right ? 'court' : 'red');
    else m('api', 'app', 'deny', s.guard ? 'Không có luật nào cho phép, nên từ chối (403).' : 'Khách không có vai "staff", bị từ chối (403).', 'court');
  }
  return out;
}

export const done = (s: S) => s.pos >= messages(s).length;
export const step = (s: S): S => (done(s) ? { ...s, pos: 0 } : { ...s, pos: s.pos + 1 });

export function init(props: Record<string, unknown>): S {
  const pick = <T,>(v: unknown, all: readonly T[], d: T): T => (all.includes(v as T) ? (v as T) : d);
  const mode = pick<Mode>(props.mode, ['password', 'mfa', 'oauth', 'refresh', 'role'], 'password');
  return {
    mode,
    attack: pick(props.attack, ATTACKS[mode], 'none'),
    guard: props.guard === true,
    factor: pick<Factor>(props.factor, ['none', 'totp', 'passkey'], 'totp'),
    who: pick<Who>(props.who, ['guest', 'staff', 'other'], 'other'),
    act: pick<Act>(props.act, ['view', 'confirm', 'refund'], 'view'),
    pos: 0,
  };
}
