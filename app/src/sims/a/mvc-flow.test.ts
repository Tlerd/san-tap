/// <reference types="node" />
import test from 'node:test';
import assert from 'node:assert/strict';
import { boxes, controllerKnows, hops, tests } from './mvc-flow.logic.ts';

test('mỗi bước nằm trong một hộp được vẽ', () => {
  for (const fat of [false, true])
    for (const api of [false, true]) {
      const b = boxes({ fat, api });
      for (const h of hops({ fat, api })) assert.ok(b.includes(h.at), h.at);
    }
});

test('fat controller: không có Model, biết nhiều hơn, test khó hơn', () => {
  assert.ok(!hops({ fat: true, api: false }).some((h) => h.at === 'Model'));
  assert.ok(controllerKnows({ fat: true, api: false }).length > controllerKnows({ fat: false, api: false }).length);
  assert.equal(tests({ fat: true, api: false }).filter((t) => t.hard).length, 2);
  assert.equal(tests({ fat: false, api: false }).filter((t) => t.hard).length, 0);
});

test('API: kết thúc ở màn React Native với JSON', () => {
  const h = hops({ fat: false, api: true });
  assert.equal(h.at(-1)!.at, 'App React Native');
  assert.match(h.at(-2)!.data, /^\{/);
});
