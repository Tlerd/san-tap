/// <reference types="node" />
import test from 'node:test';
import assert from 'node:assert/strict';
import { program, steps, type Snap } from './stack-heap.logic.ts';

const at = (s: Snap[], line: number) => s.filter((x) => x.line === line).at(-1)!;
const freed = (s: Snap[]) => s.flatMap((x) => x.heap).filter((h) => h.state === 'freed').map((h) => h.id);

test('append chung mảng rồi cấp mảng mới', () => {
  const s = steps('value');
  assert.equal(at(s, 7).heap.filter((h) => h.id.startsWith('arr')).length, 1);
  assert.ok(at(s, 9).heap.some((h) => h.id === 'arr2'));
});

test('trả giá trị không cấp phát Booking; trả con trỏ thì có và thành rác', () => {
  assert.ok(steps('value').every((x) => x.heap.every((h) => !h.id.startsWith('H'))));
  assert.deepEqual(freed(steps('value')), ['arr1']);
  assert.deepEqual(freed(steps('pointer')).sort(), ['H1', 'arr1']);
});

test('frame của newBooking được gỡ, dòng nằm trong chương trình', () => {
  for (const m of ['value', 'pointer'] as const) {
    const s = steps(m);
    assert.equal(s.at(-1)!.frames.length, 1);
    assert.ok(s.some((x) => x.frames.length === 2));
    assert.ok(s.every((x) => x.line >= 0 && x.line < program(m).length));
    // không biến nào trỏ tới ô đã bị thu hồi
    const last = s.at(-1)!;
    for (const v of last.frames[0].vars) if (v.ref) assert.ok(last.heap.some((h) => h.id === v.ref));
  }
});
