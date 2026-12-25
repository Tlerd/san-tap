const decode = (s) => decodeURIComponent(s.replaceAll('+', ' '));

export function parseForm(body) {
  const out = {};
  for (const pair of body.split('&')) {
    if (pair === '') continue;
    const at = pair.indexOf('=');
    const name = decode(at < 0 ? pair : pair.slice(0, at));
    const value = decode(at < 0 ? '' : pair.slice(at + 1));
    if (!Object.hasOwn(out, name)) out[name] = [];
    out[name].push(value);
  }
  return out;
}

export function readBooking(body) {
  const form = parseForm(body);
  const one = (name) => (Object.hasOwn(form, name) && form[name].length === 1 ? form[name][0] : '');
  const errors = [];
  if (!['1', '2', '3'].includes(one('court'))) errors.push('court');
  if (!/^0\d{9}$/.test(one('phone'))) errors.push('phone');
  if (errors.length) return { ok: false, errors };
  return { ok: true, booking: { court: Number(one('court')), phone: one('phone'), remind: Object.hasOwn(form, 'remind') } };
}
