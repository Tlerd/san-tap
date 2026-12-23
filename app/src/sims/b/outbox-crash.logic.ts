export type Strategy = 'db-first' | 'send-first' | 'outbox';
export type Crash = 'none' | 'before' | 'between' | 'after-publish' | 'ack-lost';
export type Outcome = 'correct' | 'lost' | 'phantom' | 'duplicate';
export type Config = { strategy: Strategy; crash: Crash; dedupe: boolean };
export type Result = { steps: { text: string; booking: number; sent: number; bad?: boolean }[]; booking: number; sent: number; outcome: Outcome };

export const CRASHES: Record<Strategy, Crash[]> = {
  'db-first': ['none', 'before', 'between', 'ack-lost'],
  'send-first': ['none', 'before', 'between', 'ack-lost'],
  outbox: ['none', 'before', 'between', 'after-publish', 'ack-lost'],
};

export function classify(booking: number, sent: number): Outcome {
  if (booking === 0) return sent > 0 ? 'phantom' : 'correct';
  if (sent === 0) return 'lost';
  return sent > 1 ? 'duplicate' : 'correct';
}

export function run({ strategy, crash, dedupe }: Config): Result {
  const steps: Result['steps'] = [];
  let booking = 0;
  let sent = 0;
  let handled = false;
  const log = (text: string, bad = false) => steps.push({ text, booking, sent, bad });
  const die = (where: string) => log(`Process sập ${where}.`, true);
  const save = () => {
    booking = 1;
    log('Ghi booking vào database (COMMIT).');
  };
  const deliver = () => {
    if (dedupe && handled) return log('Consumer thấy message id đã có trong inbox. Bỏ qua.');
    sent++;
    handled = true;
    log(dedupe ? 'Consumer gửi thông báo và ghi message id vào inbox.' : 'Consumer gửi thông báo cho khách.', sent > 1);
  };
  const consume = () => {
    deliver();
    if (crash === 'ack-lost') {
      log('Ack của consumer bị mất. Broker giao lại message.', true);
      deliver();
    }
  };

  if (strategy === 'db-first') {
    if (crash === 'before') die('trước khi ghi');
    else {
      save();
      if (crash === 'between') die('sau COMMIT, trước khi publish');
      else {
        log('Publish "đã đặt sân" lên broker.');
        consume();
      }
    }
  } else if (strategy === 'send-first') {
    if (crash === 'before') die('trước khi publish');
    else {
      log('Publish "đã đặt sân" lên broker.');
      consume();
      if (crash === 'between') die('sau khi publish, trước COMMIT');
      else save();
    }
  } else if (crash === 'before') {
    die('trước COMMIT. Cả booking lẫn outbox đều rollback');
  } else {
    booking = 1;
    log('Một transaction: ghi booking VÀ một dòng outbox. COMMIT.');
    if (crash === 'between') {
      die('sau COMMIT, trước khi relay gửi');
      log('Relay khởi động lại, thấy dòng outbox chưa gửi.');
    }
    log('Relay đọc outbox và publish lên broker.');
    consume();
    if (crash === 'after-publish') {
      die('sau khi publish, trước khi đánh dấu "đã gửi"');
      log('Relay chạy lại, dòng outbox vẫn "chưa gửi" nên publish lần nữa.');
      deliver();
    }
    log('Relay đánh dấu dòng outbox "đã gửi".');
  }
  return { steps, booking, sent, outcome: classify(booking, sent) };
}
