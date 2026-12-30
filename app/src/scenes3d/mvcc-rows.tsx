import React from 'react';
import { Segmented, Toggle, Txt } from '../ui';
import { THREE, V, type Paint } from './engine';
import { NAMES, current, frames, init, step, type Level, type S, type Scenario, type TxStatus, type Version } from './logic/mvcc-rows';
import { defineScene } from './types';

const STATUS: Record<TxStatus, string> = { idle: 'chưa bắt đầu', run: 'đang chạy', wait: 'đang chờ', done: 'xong', abort: 'bị huỷ' };
const SCREEN: Record<TxStatus, Paint> = { idle: 'sheet', run: 'courtSoft', wait: 'mark', done: 'court', abort: 'red' };
const FACE: Record<Version['state'], Paint> = { live: 'courtSoft', new: 'markSoft', dead: 'base3', gone: 'base3' };

export const scene = defineScene<S>({
  model: 'mvcc-rows',
  init,
  viewKey: (s) => s.scenario,
  reveal: (s, id) => (id === 'queue' && s.scenario !== 'alter' ? { ...s, scenario: 'alter', pos: 3 } : s),
  build(e) {
    e.sheet(13, 8.5, { z: 0.4 });
    const must = (name: string) => {
      const o = e.node(name);
      if (!o) throw new Error(`Thiếu node ${name} trong mô hình`);
      return o;
    };
    const list = (n: number, name: string) => Array.from({ length: n }, (_, i) => must(`${name}${i}`));
    const vers = list(6, 'node:ver');
    const faces = list(6, 'node:face');
    const tickets = list(3, 'node:ticket');
    const shackle = must('node:shackle');
    const screens = { a: must('node:screenA'), b: must('node:screenB') };
    const queue = must('part:queue');
    const flows = Object.fromEntries(
      (['a', 'b', 'c', 'vacuum'] as const).map((ch) => [ch, e.flows(ch).map((p) => e.flow(p, { color: ch === 'b' ? 'leaf' : ch === 'vacuum' ? 'court' : 'mark', on: false, width: 0.1 }))]),
    );
    const at = (i: number) => V(((i % 3) - 1) * 1.7, 0.6, -0.6 + Math.floor(i / 3) * 1.4);
    const decals = new Map<string, THREE.Object3D>();
    const shown = Array<string>(6).fill('');

    return {
      parts: { txa: must('part:txa'), txb: must('part:txb'), versions: must('part:versions'), lock: must('part:lock'), queue, vacuum: must('part:vacuum') },
      view: e.narrow ? { az: 0, el: 66 } : { az: 8, el: 42 },
      minFocus: 3,
      labelAt: { txa: e.narrow ? V(-3.6, 0.2, 2.8) : V(-4.1, 2.5, -0.4), txb: e.narrow ? V(3.6, 0.2, 2.8) : V(4.1, 2.5, -0.4), versions: V(0, 0.5, 1.8), lock: V(0, 2.7, -2), queue: V(0, 0.4, 3.6), vacuum: V(3, 1.6, -2.2) },
      quiet: ['versions', 'vacuum'],
      home: () => new THREE.Box3(V(-5.4, 0, -2.7), V(5.4, 2.3, 3.8)),
      update(s, first) {
        const dur = first ? 0 : 450;
        const f = current(s);
        const names = NAMES[s.scenario];
        for (const who of ['a', 'b'] as const) {
          const t = f[who];
          const m = e.mat(SCREEN[t.status]);
          screens[who].traverse((c) => {
            if ((c as THREE.Mesh).isMesh) (c as THREE.Mesh).material = m;
          });
          e.flag(who === 'a' ? 'txa' : 'txb', `${names[who === 'a' ? 0 : 1]}: ${t.note || STATUS[t.status]}`, t.status === 'abort' ? 'red' : t.status === 'wait' ? 'mark' : t.status === 'done' ? 'court' : null);
        }

        for (let row = 0; row < 2; row++) {
          const mine = f.versions.filter((v) => v.row === row);
          for (let k = 0; k < 3; k++) {
            const i = row * 3 + k;
            const v = mine[k];
            const node = vers[i];
            const gone = !v || v.state === 'gone';
            node.visible = !gone;
            const key = v && !gone ? `xmin ${v.xmin}${v.xmax ? `  xmax ${v.xmax}` : ''}` : '';
            if (shown[i] !== key) {
              const old = decals.get(`${i}:${shown[i]}`);
              if (old) old.visible = false;
              if (key) {
                let d = decals.get(`${i}:${key}`);
                if (!d) decals.set(`${i}:${key}`, (d = e.decal(key, 0.17, 'ink', { parent: node, x: 0, y: 0.17, z: -0.36, flat: true })));
                d.visible = true;
                if (!first && v && v.state === 'new') {
                  node.scale.setScalar(0.2);
                  e.to(node, { s: 1 }, dur);
                }
              }
              shown[i] = key;
            }
            if (v && !gone) {
              const m = e.mat(FACE[v.state]);
              faces[i].traverse((c) => {
                if ((c as THREE.Mesh).isMesh) (c as THREE.Mesh).material = m;
              });
              e.to(node, { y: v.state === 'dead' ? 0.34 : v.state === 'new' ? 0.62 : 0.4, s: 1 }, dur);
              const label = v.state === 'dead' ? `cũ: ${v.text}` : v.state === 'new' ? `mới: ${v.text}` : v.text;
              e.label(`v${i}`, label, at(i).setY(0.7), { prio: v.state === 'dead' ? 2 : 7, tone: v.state === 'new' ? 'mark' : v.state === 'dead' ? 'muted' : 'court' });
            } else e.label(`v${i}`, null);
          }
        }

        e.to(shackle, { y: f.lock ? 2.15 : 2.45 }, dur);
        e.flag('lock', f.lock ? `Khoá: ${names[f.lock === 'a' ? 0 : 1]} giữ` : 'Khoá: đang mở', f.lock ? 'mark' : null);
        queue.visible = s.scenario === 'alter';
        tickets.forEach((t, i) => (t.visible = i < f.queue));
        e.flag('queue', f.queue ? `${f.queue} SELECT đang xếp hàng` : 'Không ai phải chờ', f.queue ? 'red' : null);

        const vacuumed = f.versions.some((v) => v.state === 'gone');
        e.clearFly('vac');
        if (vacuumed && !first) e.fly([at(0), V(3, 1.1, -2.2)], { key: 'vac', size: 0.7, ms: 900, paint: 'base3' });
        flows.a.forEach((h) => h.setOn(f.actor === 'a'));
        flows.b.forEach((h) => h.setOn(f.actor === 'b'));
        flows.c.forEach((h) => h.setOn(f.actor === 'c'));
        flows.vacuum.forEach((h) => h.setOn(vacuumed));
        e.invalidate();
      },
    };
  },
  sim: { step, ms: 1600, settled: (s) => s.pos >= frames(s.scenario, s.level, s.lock).length - 1 },
  status: (s) => {
    const f = current(s);
    const n = frames(s.scenario, s.level, s.lock).length;
    return {
      text: f.say,
      tone: f.tone,
      counters: [
        { label: 'Nhịp', value: `${Math.min(s.pos, n - 1) + 1}/${n}` },
        { label: 'Phiên bản đang giữ', value: `${f.versions.filter((v) => v.state !== 'gone').length}` },
      ],
    };
  },
  Actions: ({ s, set }) => {
    const change = (p: Partial<S>) => set((v) => ({ ...v, ...p, pos: 0 }));
    return (
      <>
        <Txt v="small" tone="muted">Tình huống</Txt>
        <Segmented<Scenario> label="Tình huống" value={s.scenario} onChange={(scenario) => change({ scenario })} options={[
          { value: 'double', label: 'Đặt trùng sân' }, { value: 'lost', label: 'Mất cập nhật' }, { value: 'skew', label: 'Write skew' },
          { value: 'read', label: 'Đọc lại' }, { value: 'alter', label: 'ALTER TABLE' },
        ]} />
        {s.scenario !== 'alter' ? (
          <Segmented<Level> label="Mức cô lập" value={s.level} onChange={(level) => change({ level })} options={[
            { value: 'rc', label: 'Read Committed' }, { value: 'rr', label: 'Repeatable Read' }, { value: 'ser', label: 'Serializable' },
          ]} />
        ) : null}
        <Toggle label={s.scenario === 'alter' ? 'Đặt lock_timeout = 1s cho ALTER' : 'Khoá dòng trước khi đọc (FOR UPDATE)'} value={s.lock} onChange={(lock) => change({ lock })} />
      </>
    );
  },
});
