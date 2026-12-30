import React from 'react';
import { Btn, Row, Toggle, Txt } from '../ui';
import { Keyed, V, type THREE } from './engine';
import { CT_START_S, HOST_GB, VM_BOOT_S, kernels, ramOf, type Kind } from './logic/vm';
import { defineScene } from './types';

type S = { vm: number; ct: number; ns: boolean; cg: boolean; call: boolean; last: Kind | null };
const MAX = { vm: 6, ct: 12 };
const gb = (n: number) => n.toLocaleString('vi-VN', { maximumFractionDigits: 2 });

export const scene = defineScene<S>({
  model: 'vm-vs-container',
  init: () => ({ vm: 2, ct: 2, ns: true, cg: true, call: true, last: null }),
  build(e) {
    e.sheet(17, 7.5);
    // Mô hình Blender lo phần đứng yên và các mẫu; code nhân bản mẫu, vẽ chữ, vách namespace và đường gọi.
    const must = (name: string) => {
      const o = e.node(name);
      if (!o) throw new Error(`Thiếu node ${name} trong mô hình`);
      return o;
    };
    const template = (name: string) => {
      const o = must(name);
      o.removeFromParent();
      return o;
    };
    const guestModel = template('node:vm-guest');
    const appModel = template('node:vm-app');
    const ctModel = template('node:ct');
    const cgModel = template('node:cg');
    const hwVm = must('part:hw-vm');
    const hwCt = must('part:hw-ct');
    const hypervisor = must('part:hypervisor');
    const kernel = must('part:kernel');
    const runtime = must('part:runtime');

    const L = e.group({ x: -3.9 });
    const Rr = e.group({ x: 3.9 });
    const guests = e.group({ parent: L, y: 1.23 });
    const boxes = e.group({ parent: Rr, y: 1.43 });
    const vmAt = (i: number) => ({ x: ((i % 3) - 1) * 2.08, z: 1.05 - Math.floor(i / 3) * 2.1 });
    const ctAt = (i: number) => ({ x: ((i % 4) - 1.5) * 1.55, z: 1.55 - Math.floor(i / 4) * 1.2 });
    const vms = new Keyed<number>(e, (_, parent) => {
      const g = e.group({ parent });
      const os = e.group({ parent: g, part: 'guest' });
      os.add(guestModel.clone(true));
      e.decal('Kernel', 0.32, 'white', { parent: os, y: 0.4, z: 0.905 });
      e.decal('+ OS', 0.32, 'white', { parent: os, y: 0.86, z: 0.905 });
      const app = e.group({ parent: g, y: 1.25, part: 'vm-app' });
      app.add(appModel.clone(true));
      e.decal('App', 0.3, e.c.onInk, { parent: app, y: 0.23, z: 0.46 });
      return g;
    }, guests);
    const walls: { ns: THREE.Object3D; cg: THREE.Object3D }[] = [];
    const cts = new Keyed<number>(e, (i, parent) => {
      const g = e.group({ parent, part: 'ct-app' });
      g.add(ctModel.clone(true));
      e.decal('App', 0.28, e.c.onInk, { parent: g, y: 0.31, z: 0.376 });
      const ns = e.group({ parent: g });
      e.box(1.32, 0.95, 1.02, 'violet', { parent: ns, alpha: 0.22, r: 0.05 });
      const cg = cgModel.clone(true);
      g.add(cg);
      walls[i] = { ns, cg };
      return g;
    }, boxes);

    // Đường app gọi xuống máy của cái đầu tiên mỗi bên, chạy sát mặt trước.
    const vx = -3.9 + vmAt(0).x;
    const cx = 3.9 + ctAt(0).x;
    // Dải ống đứng yên để thấy đường đi cả khi không có chuyển động; xung chạy bên trong.
    const calls = [
      [V(vx, 2.78, 1.55), V(vx, 2.5, 1.99), V(vx, 1.26, 2.02), V(vx, 1.18, 2.28), V(vx, 0.45, 2.3)],
      [V(cx, 2.0, 1.96), V(cx, 1.46, 2.0), V(cx, 1.36, 2.28), V(cx, 0.45, 2.3)],
    ].map((pts) => {
      const pipe = e.group();
      pipe.userData.ghost = true;
      pts.slice(1).forEach((p, i) => e.bar(pts[i], p, 0.07, 'mint', pipe, 0.04));
      return { pipe, pulse: e.flow(pts, { color: 'mint', width: 0.08, speed: 1.2 }) };
    });

    // Cột đo RAM cạnh mỗi bên.
    const H = 4.4;
    const meter = (x: number) => {
      const g = e.group({ x });
      e.box(0.5, 0.1, 0.5, 'base3', { parent: g });
      const fill = e.box(0.36, 1, 0.36, 'mark', { parent: g, r: 0.02 });
      e.box(0.46, H, 0.46, 'base3', { parent: g, y: 0.1, alpha: 0.22, r: 0.03 });
      g.userData.ghost = false;
      return (ram: number, dur: number) => {
        const from = fill.scale.y;
        const to = (ram / HOST_GB) * H;
        e.animate(fill, 'fill', dur, (k) => {
          const h = from + (to - from) * k;
          fill.scale.y = h;
          fill.position.y = 0.1 + h / 2;
        });
      };
    };
    const mL = meter(-7.65);
    const mR = meter(7.65);
    const parts: Record<string, THREE.Object3D> = { 'hw-vm': hwVm, hypervisor, 'hw-ct': hwCt, kernel, runtime };
    return {
      parts: Object.defineProperties(parts, {
        // Khối đầu tiên của mỗi loại làm đại diện để soi.
        guest: { enumerable: true, get: () => vms.get(0)?.children[0] },
        'vm-app': { enumerable: true, get: () => vms.get(0)?.children[1] },
        'ct-app': { enumerable: true, get: () => cts.get(0) },
      }),
      labelAt: { 'hw-vm': V(-5.6, 0.02, 2.3), 'hw-ct': V(2.2, 0.02, 2.3), hypervisor: V(-2.2, 0.75, 2.3), kernel: V(5.6, 0.8, 2.3), runtime: V(5.6, 2.0, -1.85), guest: V(-5.9, 1.85, 2), 'vm-app': V(-5.9, 3.15, 1), 'ct-app': V(1.6, 2.55, 1.5) },
      view: e.narrow ? { az: 0, el: 30 } : { az: 0, el: 24 },
      minFocus: 3.4,
      quiet: e.narrow ? ['hw-vm', 'hw-ct', 'vm-app', 'runtime'] : [],
      update(s, now) {
        // Máy ảo mọc chậm, container mọc nhanh: cùng một ý với thời gian khởi động.
        vms.sync(range(s.vm), (i) => i, vmAt, { from: (i) => vmAt(i), dur: 2600, first: now });
        cts.sync(range(s.ct), (i) => i, ctAt, { from: (i) => ctAt(i), dur: 260, first: now });
        for (let i = 0; i < s.ct; i++) {
          walls[i].ns.visible = s.ns;
          walls[i].cg.visible = s.cg;
        }
        calls.forEach((h) => {
          h.pipe.visible = s.call;
          h.pulse.setOn(s.call);
        });
        mL(ramOf('vm', s.vm), now ? 0 : 900);
        mR(ramOf('ct', s.ct), now ? 0 : 300);
        e.label('ramL', `RAM ${gb(ramOf('vm', s.vm))}/${HOST_GB} GB`, V(-7.65, 4.6, 0), { prio: 6 });
        e.label('ramR', `RAM ${gb(ramOf('ct', s.ct))}/${HOST_GB} GB`, V(7.65, 4.6, 0), { prio: 6 });
        e.invalidate();
      },
    };
  },
  status: (s) => ({
    text:
      s.last === 'vm'
        ? `Máy ảo mới phải khởi động cả một hệ điều hành, nên mất cỡ ${VM_BOOT_S} giây và thêm 1,75 GB RAM.`
        : s.last === 'ct'
          ? 'Container mới chỉ là một process trên kernel đang chạy, nên bật trong 0,5 giây và thêm 0,25 GB RAM.'
          : s.ns && s.cg
            ? 'Namespace (vách tím) giới hạn thứ container nhìn thấy. Cgroup (vạch vàng) giới hạn CPU và RAM nó được dùng.'
            : s.ns
              ? 'Chỉ có namespace: container không thấy process của nhau, nhưng một cái vẫn có thể ăn hết RAM của máy.'
              : s.cg
                ? 'Chỉ có cgroup: mỗi container bị giới hạn RAM, nhưng vẫn nhìn thấy process và mạng của máy chủ.'
                : 'Không có vách nào thì container chỉ còn là process bình thường, nhìn thấy và tranh nhau mọi thứ.',
    tone: s.last === null && !(s.ns && s.cg) ? 'red' : 'mark',
    counters: [
      { label: `RAM cho ${s.vm} máy ảo (ví dụ)`, value: `${gb(ramOf('vm', s.vm))} GB` },
      { label: `RAM cho ${s.ct} container (ví dụ)`, value: `${gb(ramOf('ct', s.ct))} GB`, tone: 'court' },
      { label: 'Bật thêm một cái (ví dụ)', value: `${VM_BOOT_S} giây / ${gb(CT_START_S)} giây` },
      { label: 'Số kernel đang chạy', value: `${kernels('vm', s.vm)} / ${kernels('ct', s.ct)}` },
    ],
  }),
  Actions: ({ s, set }) => (
    <>
      <Row>
        <Btn small kind="primary" label="Thêm máy ảo" disabled={s.vm >= MAX.vm} onPress={() => set((v) => ({ ...v, vm: v.vm + 1, last: 'vm' }))} />
        <Btn small label="Bớt máy ảo" disabled={s.vm <= 1} onPress={() => set((v) => ({ ...v, vm: v.vm - 1, last: null }))} />
      </Row>
      <Row>
        <Btn small kind="primary" tone="court" label="Thêm container" disabled={s.ct >= MAX.ct} onPress={() => set((v) => ({ ...v, ct: v.ct + 1, last: 'ct' }))} />
        <Btn small tone="court" label="Bớt container" disabled={s.ct <= 1} onPress={() => set((v) => ({ ...v, ct: v.ct - 1, last: null }))} />
      </Row>
      <Toggle label="Vách namespace: giới hạn tầm nhìn" value={s.ns} onChange={(ns) => set((v) => ({ ...v, ns, last: null }))} />
      <Toggle label="Vạch cgroup: giới hạn CPU và RAM" value={s.cg} onChange={(cg) => set((v) => ({ ...v, cg, last: null }))} />
      <Toggle label="Hiện đường app gọi xuống máy" value={s.call} onChange={(call) => set((v) => ({ ...v, call }))} />
      {s.call ? <Txt v="small" tone="muted">Đường xanh ngọc: khi app đọc đĩa hay gửi mạng. Máy ảo đi qua kernel của nó rồi hypervisor. Container đi thẳng vào kernel chung.</Txt> : null}
    </>
  ),
});
const range = (n: number) => Array.from({ length: n }, (_, i) => i);
