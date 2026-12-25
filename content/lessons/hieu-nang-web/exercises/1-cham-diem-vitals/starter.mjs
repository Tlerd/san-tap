export function clsOf(shifts) {
  // Bản ngây thơ: cộng hết.
  return shifts.reduce((sum, s) => sum + s.value, 0);
}

export function inpOf(durations) {
  return durations.reduce((a, b) => a + b, 0) / durations.length;
}

export function summarize(views) {
  // TODO: p75 theo từng thiết bị
  return {};
}
