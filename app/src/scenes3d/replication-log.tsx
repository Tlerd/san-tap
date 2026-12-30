import React from 'react';
import { Txt } from '../ui';
import { defineScene } from './types';

/** Bản nháp: người dựng cảnh viết lại toàn bộ. */
export const scene = defineScene<Record<string, never>>({
  init: () => ({}),
  build(e) {
    e.sheet(8, 8);
    const main = e.group({ part: 'main' });
    e.box(2, 1, 2, 'base2', { parent: main, r: 0.1 });
    return { parts: { main }, view: { az: 22, el: 40 }, update: () => e.invalidate() };
  },
  status: () => ({ text: 'Cảnh đang được dựng.' }),
  Actions: () => <Txt v="small" tone="muted">Cảnh đang được dựng.</Txt>,
});
