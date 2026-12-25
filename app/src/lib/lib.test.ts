import assert from 'node:assert/strict';
import { test } from 'node:test';
import { highlight } from './highlight.ts';
import { checkLines, move, shuffleLines } from './parsons.ts';
import { reviewStep, startReview, untilWords } from './review.ts';
import { parseNumber, permutation, toOriginal } from './shuffle.ts';
import { matches, parseCompileError, weeksOf } from './text.ts';
import type { Card } from './types.ts';

test('xáo phương án rồi đổi về chỉ số gốc', () => {
  const order = permutation(5);
  assert.deepEqual([...order].sort(), [0, 1, 2, 3, 4]);
  assert.deepEqual(toOriginal([2, 0, 3, 1], new Set([0, 3])), [1, 2]);
});

test('đọc số theo cách người Việt gõ', () => {
  assert.equal(parseNumber('600'), 600);
  assert.equal(parseNumber('1.200'), 1200);
  assert.equal(parseNumber('1 200'), 1200);
  assert.equal(parseNumber('2,5'), 2.5);
  assert.equal(parseNumber('0,125'), 0.125);
  assert.equal(parseNumber('abc'), null);
  assert.equal(parseNumber(''), null);
});

test('parsons: không bao giờ xáo ra đáp án', () => {
  for (let i = 0; i < 100; i++) assert.equal(checkLines(['a', 'b'], shuffleLines(['a', 'b'])).solved, false);
  assert.equal(checkLines(['a', 'b', 'c'], shuffleLines(['a', 'b', 'c'], () => 0.999)).solved, false);
});

test('parsons: chỉ đánh dấu dòng lạc chỗ', () => {
  const lines = ['a', 'b', 'c', 'd'];
  assert.deepEqual(checkLines(lines, [3, 0, 1, 2]), { ok: [false, true, true, true], solved: false });
  assert.equal(checkLines(lines, [0, 1, 2, 3]).solved, true);
  assert.equal(checkLines(['if', '}', 'for', '}'], [0, 3, 2, 1]).solved, true);
  assert.deepEqual(move([0, 1, 2], 0, 2), [1, 2, 0]);
  assert.deepEqual(move([0, 1, 2], 0, -1), [0, 1, 2]);
});

test('tô màu: ghép lại đúng code gốc', () => {
  const samples: [string, string][] = [
    ['go', 'func (s *Service) Book(b Booking) error {\n\t// ghi chú\n\tconst q = `SELECT 1\nFROM x`\n\treturn nil // "x"\n}\n'],
    ['sql', "SELECT count(*) FROM booking -- đếm\nWHERE name = 'O''Neil';"],
    ['ts', 'const a = `x ${b}`; /* hai\ndòng */ await run(1_000)'],
    ['yaml', 'apiVersion: v1\nimage: "a#b" # ghi chú\nport: 80'],
    ['dockerfile', 'FROM golang:1.27 AS build\nCOPY --from=build /a /b'],
    ['bash', 'docker run -p 80:80 "$IMAGE" # chạy'],
    ['lạ', 'một\nhai'],
  ];
  for (const [lang, code] of samples) assert.equal(highlight(code, lang).map((l) => l.map((t) => t.s).join('')).join('\n'), code, lang);
});

test('tô màu: đúng loại', () => {
  const kind = (code: string, lang: string, s: string) => highlight(code, lang).flat().find((t) => t.s === s)?.k;
  assert.equal(kind('func Book(x int)', 'go', 'func'), 'keyword');
  assert.equal(kind('func Book(x int)', 'go', 'Book'), 'fn');
  assert.equal(kind('func Book(x int)', 'go', 'int'), 'type');
  assert.equal(kind('select 1', 'sql', 'select'), 'keyword');
  assert.equal(kind('image: nginx', 'yaml', 'image'), 'key');
  assert.equal(kind('FROM x', 'dockerfile', 'FROM'), 'keyword');
  assert.equal(highlight('a\n/* b\nc */', 'go')[2][0].k, 'comment');
});

const card = (id: string): Card => ({ id, lessonId: 'l', lessonTitle: '', trackTitle: '', front: '', back: '', reps: 0 });

test('ôn tập: phải lật thẻ rồi mới chấm, thẻ quên quay lại cuối lượt', () => {
  const now = new Date(2026, 0, 10, 9).getTime();
  const graded = (grade: 1 | 3, intervalDays: number) => ({ type: 'graded' as const, grade, intervalDays, dueAt: new Date(now + intervalDays * 86_400_000).toISOString(), now });
  let s = startReview([card('1'), card('2')]);
  assert.equal(reviewStep(s, graded(3, 3)), s);
  s = reviewStep(reviewStep(s, { type: 'flip' }), graded(1, 0));
  assert.deepEqual(s.queue.map((c) => c.id), ['2', '1']);
  assert.equal(s.flipped, false);
  s = reviewStep(reviewStep(s, { type: 'flip' }), graded(3, 3));
  assert.equal(s.last?.words, 'sau 3 ngày');
  s = reviewStep(reviewStep(s, { type: 'flip' }), graded(1, 1));
  assert.deepEqual([s.queue.length, s.graded, s.forgot], [0, 3, 2]);
});

test('khoảng thời gian bằng chữ', () => {
  const now = new Date(2026, 0, 10, 22).getTime();
  const at = (ms: number) => untilWords(new Date(now + ms).toISOString(), now);
  assert.equal(at(-1), 'ngay bây giờ');
  assert.equal(at(600_000), 'sau 10 phút');
  assert.equal(at(8 * 3_600_000), 'ngày mai');
  assert.equal(at(21 * 86_400_000), 'sau 3 tuần');
  assert.equal(at(90 * 86_400_000), 'sau 3 tháng');
});

test('tìm không cần dấu', () => {
  assert.equal(matches('khoa dong', 'Khóa một DÒNG'), true);
  assert.equal(matches('đặt', 'dat san'), true);
  assert.equal(matches('cache', 'khóa'), false);
});

test('lỗi biên dịch giữ số dòng của file người học', () => {
  const r = parseCompileError('# exercise [exercise.test]\n.\\booking.go:12:5: undefined: x\n./check_test.go:3:1: lỗi khác\nFAIL\texercise [build failed]\nFAIL\n', 'booking.go');
  assert.deepEqual(r, [{ line: 12, text: 'undefined: x' }, { line: null, text: './check_test.go:3:1: lỗi khác' }]);
});

test('lịch 12 tuần bắt đầu từ thứ hai và kết thúc ở tuần này', () => {
  const w = weeksOf([{ date: '2026-01-07', count: 2 }], new Date(2026, 0, 7), 12); // thứ tư
  assert.equal(w.length, 12);
  assert.deepEqual(w[11].map((d) => d.future), [false, false, false, true, true, true, true]);
  assert.deepEqual(w[11][2], { date: '2026-01-07', count: 2, future: false });
  assert.equal(w[11][0].date, '2026-01-05');
});

test('tô màu: html, css và các file cấu hình', () => {
  const kind = (code: string, lang: string, s: string) => highlight(code, lang).flat().find((t) => t.s === s)?.k;
  const samples: [string, string][] = [
    ['html', '<!doctype html>\n<!-- ghi\nchú -->\n<button class="nut" disabled>Đặt sân & trả tiền</button>\n'],
    ['css', '/* a */\n.nut:hover > #x { color: #0a7055; margin: 0 1.5rem; }\n@media (max-width: 40em) { a { width: calc(100% - 2px) } }'],
    ['nginx', 'server {\n  listen 80; # cổng\n  location / { proxy_pass http://app:8080; proxy_set_header Host $host; }\n}'],
    ['ini', '; ghi chú\n[Unit]\nDescription=API "đặt sân" # không phải ghi chú ở giữa\nRestart=on-failure'],
    ['hcl', 'resource "aws_instance" "api" {\n  count = 2 # hai máy\n  name  = "api-${var.env}" // x\n}'],
  ];
  for (const [lang, code] of samples) assert.equal(highlight(code, lang).map((l) => l.map((t) => t.s).join('')).join('\n'), code, lang);
  assert.equal(kind('<p class="a">x</p>', 'html', '<p'), 'keyword');
  assert.equal(kind('<p class="a">x</p>', 'html', 'class'), 'key');
  assert.equal(kind('<p class="a">x</p>', 'html', '"a"'), 'string');
  assert.equal(highlight('a\n<!-- b\nc -->', 'html')[2][0].k, 'comment');
  assert.equal(kind("Tom's sân", 'html', "'s sân"), undefined);
  assert.equal(kind('.nut { color: red; }', 'css', 'color'), 'key');
  assert.equal(kind('@media print {}', 'css', '@media'), 'keyword');
  assert.equal(kind('a { width: 10px }', 'css', '10px'), 'number');
  assert.equal(kind('listen 80; # x', 'nginx', 'listen'), 'keyword');
  assert.equal(kind('listen 80; # x', 'nginx', '# x'), 'comment');
  assert.equal(kind('return 200 $host;', 'nginx', '$host'), 'type');
  assert.equal(kind('; x', 'ini', '; x'), 'comment');
  assert.equal(kind('# x', 'ini', '# x'), 'comment');
  assert.equal(kind('[Service]', 'ini', '[Service]'), 'type');
  assert.equal(kind('ExecStart=/bin/api', 'ini', 'ExecStart'), 'key');
  assert.equal(kind('variable "x" {}', 'hcl', 'variable'), 'keyword');
  assert.equal(kind('  count = 2', 'hcl', 'count'), 'key');
  assert.equal(kind('a = true # x', 'hcl', '# x'), 'comment');
});
