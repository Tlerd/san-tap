const compare = (a, b) => {
  const i = a.findIndex((x, k) => x !== b[k]);
  return i < 0 ? 0 : a[i] - b[i];
};

function splitList(s) {
  const out = [];
  let depth = 0;
  let from = 0;
  for (let i = 0; i < s.length; i++) {
    if (s[i] === '(') depth++;
    if (s[i] === ')') depth--;
    if (s[i] === ',' && depth === 0) {
      out.push(s.slice(from, i));
      from = i + 1;
    }
  }
  out.push(s.slice(from));
  return out;
}

export function specificity(selector) {
  const total = [0, 0, 0];
  let rest = selector;
  for (;;) {
    const m = /:(where|is|not|has)\(/.exec(rest);
    if (!m) break;
    let depth = 1;
    let i = m.index + m[0].length;
    for (; depth > 0 && i < rest.length; i++) {
      if (rest[i] === '(') depth++;
      if (rest[i] === ')') depth--;
    }
    if (m[1] !== 'where') {
      const args = rest.slice(m.index + m[0].length, i - 1);
      const best = splitList(args).map(specificity).sort(compare).at(-1);
      best.forEach((n, k) => (total[k] += n));
    }
    rest = `${rest.slice(0, m.index)} ${rest.slice(i)}`;
  }
  const take = (re, column) => {
    rest = rest.replace(re, () => {
      total[column]++;
      return ' ';
    });
  };
  take(/\[[^\]]*\]/g, 1);
  take(/::[\w-]+/g, 2);
  take(/#[\w-]+/g, 0);
  take(/\.[\w-]+/g, 1);
  take(/:[\w-]+(\([^)]*\))?/g, 1);
  take(/[a-zA-Z][\w-]*/g, 2);
  return total;
}

export function winner(decls, layers = []) {
  const key = (d, order) => {
    const rank = d.layer ? layers.indexOf(d.layer) : layers.length;
    return [d.important ? 1 : 0, d.important ? -rank : rank, ...specificity(d.selector), order];
  };
  return decls.map((d, i) => [key(d, i), d]).sort((a, b) => compare(a[0], b[0])).at(-1)[1];
}
