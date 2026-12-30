import React from 'react';
import { Btn, Row, Txt } from '../ui';
import { THREE } from './engine';
import { BLOCKS, PAGES, PER_BLOCK, RECORDS, apply, broken, initDisk, onDisk, stale, type Disk, type Op, type Page } from './logic/disk';
import { defineScene } from './types';

type S = Disk & { linux: boolean };

function skin(obj: THREE.Object3D, mat: THREE.Material | null) {
  obj.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || m.userData.ghost) return;
    m.userData.base ??= m.material;
    m.material = mat ?? (m.userData.base as THREE.Material);
  });
}

export const scene = defineScene<S>({
  model: 'disk-storage',
  init: (props) => ({ ...initDisk(), linux: props.linux === true }),
  build(e) {
    e.sheet(17, 7.5, { y: -0.14, x: 0.8 });
    const must = (name: string) => {
      const o = e.node(name);
      if (!o) throw new Error(`Thiếu node ${name} trong mô hình`);
      return o;
    };
    const app = must('part:app');
    const cache = must('part:cache');
    const ssd = must('part:ssd');
    const controller = must('part:controller');
    const block = must('part:block');
    const replica = must('part:replica');
    const backup = must('part:backup');
    for (let b = 1; b < BLOCKS; b++) must(`node:block${b}`).userData.part = 'block';

    const made = new Map<string, THREE.Mesh>();
    const shown = new Map<string, THREE.Mesh>();
    const card = (name: string, text: string | null, y: number, h: number, paint: THREE.Material | null) => {
      const n = must(`node:${name}`);
      n.visible = text !== null;
      const old = shown.get(name);
      if (old) old.visible = false;
      if (text === null) return;
      skin(must(`node:${name}-skin`), paint);
      const key = `${name}|${text}`;
      let m = made.get(key);
      if (!m) made.set(key, (m = e.decal(text, h, 'chip', { parent: n, y, flat: true })));
      m.visible = true;
      shown.set(name, m);
    };

    const flows = (['write', 'fsync', 'replica', 'backup'] as const).map((ch) => ({
      ch,
      list: e.flows(ch).map((p) => e.flow(p, { color: ch === 'replica' ? 'violet' : ch === 'backup' ? 'court' : 'mark', width: 0.1, on: false })),
    }));
    const label = (t: string, x: number, z: number) => e.decal(t, 0.32, 'ink', { x, y: 0.02, z, flat: true });
    label('RAM của app', -5.6, 1.6);
    label('RAM của kernel', -2.4, 1.9);
    label('SSD', 1.9, 3);
    label('Máy khác', 6.6, -0.25);
    label('Ổ rời', 6.6, 3.35);

    return {
      parts: { app, cache, ssd, controller, block, replica, backup },
      view: e.narrow ? { az: 0, el: 62 } : { az: 8, el: 48 },
      quiet: e.narrow ? ['controller', 'block'] : [],
      minFocus: 3.2,
      labelAt: {
        app: new THREE.Vector3(-5.6, 1.7, -1.1),
        cache: new THREE.Vector3(-2.4, 0.4, -1.8),
        ssd: new THREE.Vector3(2.8, 0.4, -2.8),
        block: new THREE.Vector3(0.2, 0.5, -2.6),
        controller: new THREE.Vector3(1.9, 0.5, 2.1),
        replica: new THREE.Vector3(6.6, 0.9, -3.0),
        backup: new THREE.Vector3(8.1, 0.5, 1.9),
      },
      update(s) {
        for (let i = 0; i < RECORDS; i++) {
          const a = s.app[i];
          card(`arec${i}`, a ? `đơn ${a.id}` : null, 0.15, 0.24, null);
          const c = s.cache[i];
          card(`crec${i}`, c ? `đơn ${c.id} · v${c.ver}` : null, 0.15, 0.24, c && !c.dirty ? e.mat('mint') : null);
          const r = s.replica[i];
          card(`rrec${i}`, r ? `đơn ${r.id} · v${r.ver}` : null, 0.15, 0.23, e.mat('violet'));
          const b = s.backup[i];
          card(`brec${i}`, b ? `đơn ${b.id} · v${b.ver}` : null, 0.15, 0.22, e.mat('mint'));
        }
        for (let i = 0; i < PAGES; i++) {
          const p: Page | null = s.pages[i];
          card(`page${i}`, p ? (p.live ? `đơn ${p.id} v${p.ver}` : 'rác') : null, 0.15, 0.2, p && !p.live ? e.mat('base3') : p ? e.mat('mint') : null);
        }
        for (const f of flows) f.list.forEach((h) => h.setOn(f.ch === s.flow || (s.flow === 'fsync' && f.ch === 'replica')));
        e.flag('cache', s.cache.some((r) => r.dirty) ? 'Page cache: chưa xuống ổ' : 'Page cache', null);
        e.flag('ssd', broken(s) ? `SSD: thiếu ${broken(s)} đơn` : 'SSD', broken(s) ? 'red' : null);
        e.invalidate();
      },
    };
  },
  status: (s) => ({
    text: s.note,
    tone: s.tone,
    counters: [
      { label: 'Đã báo "đã lưu"', value: `${s.promised.length}` },
      { label: 'Còn trên SSD', value: `${onDisk(s).length}` },
      { label: 'Trong backup', value: `${s.backup.length}` },
      { label: `Trang rác / ${PAGES}`, value: `${stale(s)}` },
    ],
  }),
  Actions: ({ s, set }) => {
    const B = (label: string, op: Op, primary = false) => <Btn small kind={primary ? 'primary' : undefined} label={label} onPress={() => set((v) => ({ ...v, ...apply(v, op, v.linux) }))} />;
    return (
      <>
        <Txt v="small" tone="muted">Đưa một đơn đi từng chặng</Txt>
        <Row>
          {B('Tạo đơn', 'create', true)}
          {B('write', 'write')}
          {B('fsync', 'fsync')}
          {B('Sửa đơn mới nhất', 'update')}
        </Row>
        <Txt v="small" tone="muted">Gây sự cố</Txt>
        <Row>
          {B('Process chết', 'kill')}
          {B('Mất điện', 'power')}
          {B(s.linux ? 'rm file' : 'DELETE nhầm', 'delete')}
          {B('Ổ hỏng', 'fail')}
        </Row>
        <Txt v="small" tone="muted">Giữ cho bền</Txt>
        <Row>
          {B('Sao lưu', 'backup')}
          {B('Khôi phục', 'restore')}
          {B(`Dọn block (${PER_BLOCK} trang)`, 'gc')}
          <Btn small kind="quiet" label="Làm lại" onPress={() => set((v) => ({ ...initDisk(), linux: v.linux }))} />
        </Row>
      </>
    );
  },
});
