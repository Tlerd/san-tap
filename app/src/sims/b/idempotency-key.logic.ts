export type Scenario = 'retry' | 'concurrent' | 'diff-body';
export type Failure = 'none' | 'before-charge' | 'after-charge' | 'response-lost';
export type Config = { scenario: Scenario; failure: Failure; useKey: boolean; fingerprint: boolean };
export type Actor = 'Client' | 'API' | 'Cổng thanh toán';
export type Ev = { who: Actor; text: string; bad?: boolean; balance: number; charges: number };
export type Result = { events: Ev[]; charges: number; balance: number; wanted: number };

export const START = 500_000;
export const PRICE = 200_000;
export const OTHER_PRICE = 300_000;
export const vnd = (n: number) => `${String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.')}đ`;

export function run(cfg: Config): Result {
  const events: Ev[] = [];
  let balance = START;
  let charges = 0;
  const log = (who: Actor, text: string, bad = false) => events.push({ who, text, bad, balance, charges });
  const charge = (amount: number) => {
    balance -= amount;
    charges++;
    log('Cổng thanh toán', `Trừ ${vnd(amount)} từ tài khoản khách.`, charges > 1);
  };
  const key = cfg.useKey ? ' kèm Idempotency-Key k1' : ' (không có key)';
  const send = (amount: number, label = 'Gửi') => log('Client', `${label} POST /payments ${vnd(amount)}${key}.`);
  let wanted = PRICE;

  if (cfg.scenario === 'concurrent') {
    send(PRICE, 'Gửi lần 1:');
    send(PRICE, 'Gửi lần 2, cùng lúc (bấm đúp):');
    if (cfg.useKey) {
      log('API', 'Request 1 chèn khóa k1 (UNIQUE) thành công, trạng thái "đang xử lý".');
      log('API', 'Request 2 chèn k1 bị từ chối vì trùng. Trả 409 "đang xử lý, thử lại sau".');
      charge(PRICE);
      log('API', 'Lưu kết quả vào k1, trả 200 cho request 1.');
    } else {
      log('API', 'Không có gì để nhận ra hai request là một. Cả hai cùng đi tiếp.');
      charge(PRICE);
      charge(PRICE);
    }
  } else if (cfg.scenario === 'diff-body') {
    send(PRICE, 'Gửi:');
    if (cfg.useKey) log('API', 'Lưu k1 cùng fingerprint (hash của body).');
    charge(PRICE);
    log('API', 'Trả 200.');
    send(OTHER_PRICE, 'Gửi body khác nhưng dùng lại khóa cũ:');
    if (!cfg.useKey) {
      wanted = PRICE + OTHER_PRICE;
      log('API', 'Không có key nên đây là một thanh toán mới.');
      charge(OTHER_PRICE);
    } else if (cfg.fingerprint) {
      log('API', 'k1 đã có nhưng fingerprint khác. Trả 422, không làm gì.');
    } else {
      wanted = PRICE + OTHER_PRICE;
      log('API', `k1 đã có, API trả lại kết quả cũ (${vnd(PRICE)}). Client tưởng đã trả ${vnd(OTHER_PRICE)}.`, true);
    }
  } else {
    const f = cfg.failure;
    send(PRICE);
    if (cfg.useKey) log('API', 'Lưu k1, trạng thái "đang xử lý".');
    if (f === 'before-charge') {
      log('API', 'Sập trước khi gọi cổng thanh toán.', true);
    } else {
      log('API', cfg.useKey ? 'Gọi cổng thanh toán, chuyển tiếp k1.' : 'Gọi cổng thanh toán.');
      charge(PRICE);
      if (f === 'after-charge') log('API', 'Sập sau khi trừ tiền, trước khi lưu kết quả.', true);
      else {
        log('API', cfg.useKey ? 'Lưu kết quả 200 vào k1.' : 'Ghi nhận thanh toán.');
        if (f === 'response-lost') log('API', 'Trả 200, nhưng mạng làm mất response.', true);
        else log('API', 'Trả 200. Client nhận được.');
      }
    }
    if (f !== 'none') {
      send(PRICE, 'Hết thời gian chờ, gửi lại:');
      if (cfg.useKey && f === 'response-lost') {
        log('API', 'k1 đã xong. Trả lại đúng response đã lưu, không gọi cổng thanh toán.');
      } else {
        if (cfg.useKey) {
          log('API', 'k1 còn "đang xử lý" và đã quá hạn giữ. Làm tiếp, gọi cổng thanh toán với k1.');
          if (f === 'after-charge') log('Cổng thanh toán', 'k1 đã trừ tiền rồi. Trả lại giao dịch cũ, không trừ nữa.');
          else charge(PRICE);
        } else {
          log('API', 'Coi là request mới.');
          charge(PRICE);
        }
        log('API', 'Trả 200.');
      }
    }
  }
  return { events, charges, balance, wanted };
}
