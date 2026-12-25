import { rng } from '../b/rng.ts';

/** Time is in minutes. The metric is the percentage of failed or abusive requests (example numbers). */
export type Scenario = 'deploy' | 'key';
export type Action = 'wait' | 'logs' | 'rollback' | 'block' | 'restart' | 'inform';
export const START = 10;
export const ACTIONS: Record<Action, { label: string; minutes: number }> = {
  wait: { label: 'Đợi thêm 1 phút', minutes: 1 },
  logs: { label: 'Xem log', minutes: 4 },
  rollback: { label: 'Rollback bản mới', minutes: 3 },
  block: { label: 'Khóa API key đối tác', minutes: 2 },
  restart: { label: 'Restart API', minutes: 2 },
  inform: { label: 'Báo người dùng', minutes: 3 },
};
export const CAUSE: Record<Scenario, string> = {
  deploy: 'Log cho thấy lỗi nil pointer ở luồng đặt sân, bắt đầu đúng lúc bản mới lên.',
  key: 'Log cho thấy một API key của đối tác gọi hoàn tiền dồn dập từ địa chỉ lạ. Không có bản mới nào.',
};

/** A normal day: low noise with a few short spikes. Seeded, so every run is the same. */
const day = (() => {
  const rnd = rng(7).next;
  return Array.from({ length: 1440 }, () => (rnd() < 0.008 ? 4 + rnd() * 10 : rnd() * 2.5));
})();
export const falseAlarms = (threshold: number) => day.filter((v, i) => v >= threshold && (i === 0 || day[i - 1] < threshold)).length;

const ramp = (m: number) => (m < START ? 1 : Math.min(36, 1 + (m - START) * 2));

export function run(scenario: Scenario, threshold: number, actions: Action[]) {
  let detect = START;
  while (ramp(detect) < threshold) detect++;
  const values = Array.from({ length: detect + 1 }, (_, m) => ramp(m));
  let mitigate: number | null = null;
  let recover: number | null = null;
  let informed: number | null = null;
  let known = false;
  let blocked = false;
  let restartedAt = -100;
  const push = () => {
    const m = values.length;
    const since = m - restartedAt;
    let v = mitigate !== null ? Math.max(1, values[m - 1] * 0.5) : Math.min(ramp(m), since >= 0 && since < 5 ? 4 + since * 7 : 100);
    if (blocked && scenario === 'deploy') v += mitigate !== null ? 0 : 12;
    values.push(v);
    if (mitigate !== null && recover === null && v <= 2) recover = m;
  };
  for (const a of actions) {
    for (let i = 0; i < ACTIONS[a].minutes; i++) push();
    const now = values.length - 1;
    if (a === 'logs') known = true;
    if (a === 'inform') informed ??= now;
    if (a === 'restart') restartedAt = now + 1;
    if (a === 'block') blocked = true;
    if (mitigate === null && ((a === 'rollback' && scenario === 'deploy') || (a === 'block' && scenario === 'key'))) mitigate = now;
  }
  // Once the cause is gone, show the rest of the recovery without more clicks.
  while (mitigate !== null && recover === null) push();
  const damage = Math.round(values.slice(START).reduce((sum, v) => sum + Math.max(0, v - 2), 0));
  return { values, detect, mitigate, recover, informed, known, damage };
}
