export type Style = 'orchestration' | 'choreography';
export type StepState = 'chờ' | 'xong' | 'lỗi' | 'đang bù' | 'bù lỗi' | 'đã bù';
export type Config = { style: Style; failAt: number | null; flakyComp: number | null };
export type Ev = { text: string; bad?: boolean; states: StepState[] };

export const STEPS = [
  { name: 'Đặt sân', service: 'Booking', ok: 'BookingCreated', command: 'tạo booking PENDING', comp: 'hủy booking' },
  { name: 'Giữ tiền', service: 'Payment', ok: 'MoneyHeld', command: 'giữ tiền', comp: 'nhả tiền đã giữ' },
  { name: 'Báo chủ sân', service: 'Owner', ok: 'OwnerNotified', command: 'báo chủ sân', comp: 'gửi tin hủy cho chủ sân' },
  { name: 'Xác nhận', service: 'Booking', ok: 'BookingConfirmed', command: 'chuyển booking sang CONFIRMED', comp: 'bỏ xác nhận' },
] as const;
export const FLAKY_TIMES = 2;

export function run({ style, failAt, flakyComp }: Config): Ev[] {
  const states: StepState[] = STEPS.map(() => 'chờ');
  const events: Ev[] = [];
  const log = (text: string, bad = false) => events.push({ text, bad, states: states.slice() });
  const orch = style === 'orchestration';

  let failed = -1;
  for (let i = 0; i < STEPS.length; i++) {
    const st = STEPS[i];
    if (orch) log(`Orchestrator gửi lệnh "${st.command}" cho ${st.service}.`);
    else log(i === 0 ? `${st.service} nhận yêu cầu của khách.` : `${st.service} nghe thấy ${STEPS[i - 1].ok} và tự làm "${st.command}".`);
    if (failAt === i) {
      states[i] = 'lỗi';
      failed = i;
      log(orch ? `${st.service} trả lời: thất bại.` : `${st.service} phát sự kiện ${st.name} thất bại.`, true);
      break;
    }
    states[i] = 'xong';
    log(orch ? `${st.service} trả lời: xong.` : `${st.service} phát ${st.ok}.`);
  }
  if (failed < 0) {
    log('Saga hoàn tất: mọi bước đều xong.');
    return events;
  }
  for (let i = failed - 1; i >= 0; i--) {
    const st = STEPS[i];
    states[i] = 'đang bù';
    log(orch ? `Orchestrator ra lệnh bù: ${st.comp}.` : `${st.service} nghe tin thất bại và tự ${st.comp}.`);
    if (flakyComp === i) {
      for (let n = 1; n <= FLAKY_TIMES; n++) {
        states[i] = 'bù lỗi';
        log(`Lệnh bù "${st.comp}" lỗi (lần ${n}). Chờ rồi thử lại, không được bỏ.`, true);
        states[i] = 'đang bù';
        log(`Thử lại "${st.comp}" (lệnh bù phải idempotent).`);
      }
    }
    states[i] = 'đã bù';
    log(`Đã ${st.comp}.`);
  }
  log(failed === 0 ? 'Chưa bước nào xong nên không có gì phải bù.' : 'Saga kết thúc ở trạng thái đã hủy: mọi việc đã làm đều được bù.');
  return events;
}
