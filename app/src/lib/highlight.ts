export type TokenKind = 'plain' | 'comment' | 'string' | 'number' | 'keyword' | 'type' | 'fn' | 'key';
export type Token = { k: TokenKind; s: string };

type Lang = { rules: [TokenKind, RegExp][]; keywords: Set<string>; types: Set<string>; ignoreCase?: boolean };
const words = (s: string) => new Set(s.split(' '));

const NUM: [TokenKind, RegExp] = ['number', /0[xX][\da-fA-F_]+|\d[\d_]*(?:\.\d+)?(?:[eE][+-]?\d+)?/y];
const DQ: [TokenKind, RegExp] = ['string', /"(?:\\.|[^"\\\n])*"?/y];
const SQ: [TokenKind, RegExp] = ['string', /'(?:\\.|[^'\\\n])*'?/y];
const TICK: [TokenKind, RegExp] = ['string', /`(?:\\[\s\S]|[^`\\])*`?/y];
const SLASH: [TokenKind, RegExp][] = [
  ['comment', /\/\/[^\n]*/y],
  ['comment', /\/\*[\s\S]*?(?:\*\/|$)/y],
];
// Dấu # chỉ mở ghi chú khi đứng đầu dòng hoặc sau khoảng trắng.
const HASH: [TokenKind, RegExp] = ['comment', /(?<![^\s])#[^\n]*/y];

const GO: Lang = {
  rules: [...SLASH, DQ, ['string', /`[^`]*`?/y], SQ, NUM],
  keywords: words('break case chan const continue default defer else fallthrough for func go goto if import interface map package range return select struct switch type var nil true false iota'),
  types: words('string int int8 int16 int32 int64 uint uint8 uint16 uint32 uint64 uintptr byte rune float32 float64 bool error any comparable'),
};
const JS: Lang = {
  rules: [...SLASH, DQ, SQ, TICK, NUM],
  keywords: words(
    'as async await break case catch class const continue debugger default delete do else enum export extends finally for from function if implements import in instanceof interface let new null of private protected public readonly return satisfies static super switch this throw true false try type typeof undefined var void while yield',
  ),
  types: words('string number boolean unknown never any object Promise Record Partial Map Set Array Date Error'),
};
const SQL: Lang = {
  rules: [['comment', /--[^\n]*/y], ['comment', /\/\*[\s\S]*?(?:\*\/|$)/y], ['string', /'(?:''|[^'])*'?/y], ['plain', /"[^"\n]*"?/y], NUM],
  keywords: words(
    'add all alter analyze and as asc begin between by case check commit conflict constraint create cross default delete desc distinct do drop else end exclude exists explain foreign from full group having if ilike in index inner insert into is isolation join key left level like limit lock nothing not null offset on or order outer partition plan primary query references returning right rollback row rows select serializable set share skip locked table then to transaction trigger union unique update using values view when where with over gist',
  ),
  types: words('int integer bigint smallint serial bigserial text varchar char boolean numeric decimal real uuid timestamp timestamptz date time interval json jsonb blob'),
  ignoreCase: true,
};
const YAML: Lang = {
  rules: [HASH, ['key', /(?:[\w./-]+|"[^"\n]*")(?=:(?:\s|$))/y], DQ, SQ, NUM],
  keywords: words('true false null yes no on off'),
  types: new Set(),
};
const DOCKER: Lang = {
  rules: [HASH, ['keyword', /(?<=^[ \t]*)(?:FROM|RUN|CMD|LABEL|EXPOSE|ENV|ADD|COPY|ENTRYPOINT|VOLUME|USER|WORKDIR|ARG|ONBUILD|STOPSIGNAL|HEALTHCHECK|SHELL)\b/my], ['keyword', /\bAS\b/y], ['type', /--[\w-]+/y], DQ, SQ, NUM],
  keywords: new Set(),
  types: new Set(),
};
const BASH: Lang = {
  rules: [HASH, ['string', /"(?:\\[\s\S]|[^"\\])*"?/y], ['string', /'[^']*'?/y], ['type', /\$\{[^}\n]*\}|\$\w+/y], ['type', /(?<=\s)--?[A-Za-z][\w-]*/y], NUM],
  keywords: words('if then else elif fi for in do done while until case esac function return export local set cd echo exit source sudo'),
  types: new Set(),
};

// Chữ giữa các thẻ để nguyên: dấu nháy trong câu chữ không được mở chuỗi.
const HTML: Lang = {
  rules: [
    ['comment', /<!--[\s\S]*?(?:-->|$)/y],
    ['keyword', /<\/?[A-Za-z!][\w:-]*|\/?>/y],
    ['key', /(?<=<[A-Za-z][^<>]*\s)[\w:@.-]+/y],
    ['string', /(?<==\s*)(?:"[^"]*"?|'[^']*'?)/y],
    ['plain', /[^<>\s/="']+|["']/y],
  ],
  keywords: new Set(),
  types: new Set(),
};
const CSS: Lang = {
  rules: [
    ['comment', /\/\*[\s\S]*?(?:\*\/|$)/y],
    DQ,
    SQ,
    ['keyword', /@[\w-]+|!important/y],
    ['key', /(?<=(?:^|[{;])\s*)-{0,2}[A-Za-z][\w-]*(?=\s*:[^{}]*(?:;|\}|$))/y],
    ['number', /#[\da-fA-F]{3,8}\b|(?<![\w-])-?(?:\d*\.)?\d+(?:%|[A-Za-z]+)?/y],
    ['type', /[.#][A-Za-z_][\w-]*|::?[A-Za-z-]+/y],
    ['plain', /-{0,2}[A-Za-z_][\w-]*/y],
  ],
  keywords: new Set(),
  types: new Set(),
};
const NGINX: Lang = {
  rules: [HASH, DQ, SQ, ['type', /\$\{?\w+\}?/y], ['keyword', /(?<=(?:^|[{;])[ \t]*)[a-z_]+/my], ['plain', /[^\s;{}"'$#]+/y]],
  keywords: new Set(),
  types: new Set(),
};
const INI: Lang = {
  rules: [
    ['comment', /(?<=^[ \t]*)[#;][^\n]*/my],
    ['type', /(?<=^[ \t]*)\[[^\]\n]*\]/my],
    ['key', /(?<=^[ \t]*)[^\s=[#;][^=\n]*?(?=[ \t]*=)/my],
    DQ,
    NUM,
  ],
  keywords: words('true false yes no on off'),
  types: new Set(),
};
const HCL: Lang = {
  rules: [HASH, ...SLASH, DQ, ['key', /(?<=^[ \t]*)[A-Za-z_][\w-]*(?=[ \t]*=(?!=))/my], NUM],
  keywords: words('resource data variable output module provider terraform locals true false null for in if'),
  types: words('string number bool list map set object tuple any'),
};

const LANGS: Record<string, Lang> = {
  go: GO, js: JS, javascript: JS, mjs: JS, jsx: JS, ts: JS, tsx: JS, typescript: JS, json: JS, sql: SQL, yaml: YAML, yml: YAML,
  dockerfile: DOCKER, docker: DOCKER, bash: BASH, sh: BASH, shell: BASH,
  html: HTML, css: CSS, nginx: NGINX, ini: INI, hcl: HCL, terraform: HCL,
};
const HAS_CALLS = new Set<Lang>([GO, JS, SQL]);
const WORD = /[\p{L}_$][\p{L}\p{M}\p{N}_$]*/uy;

/** Tách code thành từng dòng, mỗi dòng là các mảnh có loại. Ghép lại luôn ra đúng code gốc. */
export function highlight(code: string, lang: string): Token[][] {
  const L = LANGS[lang.toLowerCase()];
  const lines: Token[][] = [[]];
  const push = (k: TokenKind, s: string) => {
    s.split('\n').forEach((part, i) => {
      if (i) lines.push([]);
      if (!part) return;
      const line = lines[lines.length - 1];
      const last = line[line.length - 1];
      if (last && last.k === k) last.s += part;
      else line.push({ k, s: part });
    });
  };
  if (!L) {
    push('plain', code);
    return lines;
  }
  let i = 0;
  outer: while (i < code.length) {
    for (const [k, re] of L.rules) {
      re.lastIndex = i;
      const m = re.exec(code);
      if (m && m[0]) {
        push(k, m[0]);
        i += m[0].length;
        continue outer;
      }
    }
    WORD.lastIndex = i;
    const w = WORD.exec(code)?.[0];
    if (w) {
      const key = L.ignoreCase ? w.toLowerCase() : w;
      const call = HAS_CALLS.has(L) && code[i + w.length] === '(';
      push(L.keywords.has(key) ? 'keyword' : L.types.has(key) ? 'type' : call ? 'fn' : 'plain', w);
      i += w.length;
      continue;
    }
    push('plain', code[i]);
    i++;
  }
  return lines;
}
