/** Teaching model of RFC 6749 authorization code, RFC 7636 (PKCE) and RFC 9700. All values are symbolic. */
export type Attack = 'none' | 'leak' | 'redirect' | 'csrf';
export type Opts = { state: boolean; pkce: boolean; exact: boolean };
export type Actor = 'Trình duyệt' | 'App server' | 'Identity provider' | 'Kẻ gian';
export type Step = { who: Actor; text: string; bad?: boolean };
export type Outcome = 'ok' | 'blocked' | 'leaked' | 'takeover' | 'wrong-account';

const s = (who: Actor, text: string, bad?: boolean): Step => ({ who, text, bad });

export function codeFlow(attack: Attack, o: Opts): { steps: Step[]; outcome: Outcome; why: string } {
  const start = s('App server', `Tạo ${o.state ? 'state ngẫu nhiên, ' : ''}${o.pkce ? 'code_verifier và code_challenge = SHA-256(verifier), ' : ''}rồi chuyển trình duyệt sang identity provider.`);
  const login = s('Identity provider', 'Người dùng đăng nhập và đồng ý. IdP tạo authorization code dùng một lần.');
  const callback = s('Trình duyệt', `Về redirect_uri của app, mang theo code${o.state ? ' và state' : ''}.`);
  const checkState = s('App server', o.state ? 'So state với state đã lưu cho phiên này: khớp.' : 'Không có state để so.', !o.state);
  const exchange = s('App server', `Gửi code, client secret${o.pkce ? ' và code_verifier' : ''} tới token endpoint.`);
  const tokens = s('Identity provider', `${o.pkce ? 'SHA-256(verifier) khớp challenge. ' : ''}Trả access token.`);

  if (attack === 'none') return { steps: [start, login, callback, checkState, exchange, tokens], outcome: 'ok', why: 'Đăng nhập thật chạy đúng. Thiếu lớp bảo vệ thì không ai thấy, cho tới khi có kẻ thử.' };

  if (attack === 'leak') {
    const head = [start, login, s('Kẻ gian', 'Đọc được code của nạn nhân (qua log hoặc lịch sử) trước khi nó được dùng.', true), s('Kẻ gian', 'Tự mở một lần đăng nhập ở app, rồi thay code của mình bằng code của nạn nhân.', true)];
    const send = s('App server', `Đổi code đó bằng ${o.pkce ? 'verifier của phiên kẻ gian' : 'client secret'}.`);
    return o.pkce
      ? { steps: [...head, send, s('Identity provider', 'Verifier không khớp challenge gắn với code. Từ chối.')], outcome: 'blocked', why: 'PKCE buộc code vào đúng phiên đã xin nó, nên code lấy cắp trở nên vô dụng.' }
      : { steps: [...head, send, s('Identity provider', 'Code hợp lệ, client hợp lệ. Trả token của nạn nhân.', true)], outcome: 'takeover', why: 'Không có PKCE: kẻ gian được đăng nhập thành nạn nhân. state không giúp, vì state là của chính phiên kẻ gian.' };
  }

  if (attack === 'redirect') {
    const link = s('Kẻ gian', 'Gửi cho nạn nhân link đăng nhập thật nhưng đổi redirect_uri sang địa chỉ của mình.', true);
    return o.exact
      ? { steps: [link, s('Identity provider', 'redirect_uri không trùng từng ký tự với địa chỉ đã đăng ký. Dừng, không chuyển hướng.')], outcome: 'blocked', why: 'So khớp chính xác chặn ngay ở bước đầu (RFC 9700).' }
      : {
          steps: [link, s('Identity provider', 'Quy tắc lỏng (tiền tố hoặc wildcard) chấp nhận địa chỉ này.', true), login, s('Kẻ gian', 'Nhận code của nạn nhân tại máy mình.', true)],
          outcome: 'leaked',
          why: 'Code lọt ra ngoài. PKCE không cứu được vì kẻ gian tự viết request. App không giữ secret (mobile, SPA) thì kẻ gian đổi được token.',
        };
  }

  const head = [s('Kẻ gian', 'Đăng nhập bằng tài khoản của chính mình và giữ lại code chưa dùng.', true), s('Kẻ gian', 'Lừa trình duyệt nạn nhân (đang đăng nhập dở) mở callback của app kèm code đó.', true)];
  if (o.state) return { steps: [...head, s('App server', 'state thiếu hoặc không khớp phiên của nạn nhân. Từ chối.')], outcome: 'blocked', why: 'state buộc callback vào đúng trình duyệt đã bắt đầu đăng nhập.' };
  if (o.pkce) return { steps: [...head, checkState, exchange, s('Identity provider', 'Code này gắn với challenge của kẻ gian, không khớp verifier của nạn nhân. Từ chối.')], outcome: 'blocked', why: 'Thiếu state nhưng PKCE vẫn chặn được CSRF. RFC 9700 cho phép dựa vào PKCE khi chắc IdP ép buộc nó.' };
  return { steps: [...head, checkState, exchange, s('Identity provider', 'Code hợp lệ. Trả token của tài khoản kẻ gian.', true)], outcome: 'wrong-account', why: 'Nạn nhân đang dùng tài khoản của kẻ gian mà không biết. Mọi thứ họ nhập vào sẽ tới tay kẻ gian.' };
}

export type Session = { current: number; app: number; thief: number | null; revoked: boolean; ok: boolean; log: Step[] };
export type RefreshOpts = { rotate: boolean; detect: boolean };
export const session = (): Session => ({ current: 1, app: 1, thief: null, revoked: false, ok: true, log: [] });
const add = (x: Session, step: Step): Step[] => [...x.log, step].slice(-8);

export const steal = (x: Session): Session => ({ ...x, thief: x.app, ok: true, log: add(x, s('Kẻ gian', `Chép được refresh token R${x.app} của app.`, true)) });

export function refresh(x: Session, by: 'app' | 'thief', o: RefreshOpts): Session {
  const token = by === 'app' ? x.app : x.thief;
  const who: Actor = by === 'app' ? 'App server' : 'Kẻ gian';
  if (token === null) return x;
  if (x.revoked) return { ...x, ok: false, log: add(x, s(who, `R${token}: cả dòng token đã bị thu hồi. Phải đăng nhập lại.`, by === 'app')) };
  if (!o.rotate) return { ...x, ok: true, log: add(x, s(who, `Dùng R${token}, nhận access token mới. R${token} vẫn dùng tiếp được.`, by === 'thief')) };
  if (token === x.current) {
    const next = token + 1;
    return { ...x, current: next, [by]: next, ok: true, log: add(x, s(who, `Dùng R${token}, nhận access token và R${next}. R${token} hết hiệu lực.`, by === 'thief')) };
  }
  if (o.detect) return { ...x, revoked: true, ok: false, log: add(x, s('Identity provider', `R${token} đã dùng rồi mà được gửi lại. Thu hồi cả dòng token.`, true)) };
  return { ...x, ok: false, log: add(x, s('Identity provider', `R${token} đã cũ, từ chối. Không thu hồi gì thêm.`, by === 'app')) };
}
