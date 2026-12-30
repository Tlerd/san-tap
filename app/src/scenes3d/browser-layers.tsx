import React from 'react';
import { Segmented } from '../ui';
import { V, type Engine, type FlowHandle, type Paint, type THREE } from './engine';
import { redo, type Change, type Stage } from './logic/browser';
import { STAGES as IDS, liveSegments } from './logic/pipeline';
import { defineScene } from './types';

type S = { change: Change };
const NAMES: Record<Stage, string> = { html: 'HTML', dom: 'Cây DOM', style: 'Style', layout: 'Bố cục', paint: 'Vẽ', composite: 'Ghép lớp' };
// Khớp với blender/scenes/browser-layers.py.
const H = 3;
const GAP = 2.2;
const RISE = 1.5;
const SLANT = 1.9;
const LIFT = H / 2 + 0.25;

/** Vẽ trong mặt phẳng của một tấm: u sang phải, v lên trên, z nhô ra. */
function pen(e: Engine, g: THREE.Object3D) {
  const rect = (u: number, v: number, w: number, h: number, p: Paint, z = 0.03, d = 0.05) => e.box(w, h, d, p, { parent: g, x: u, y: v - h / 2, z, r: 0.015, shadow: false });
  const text = (t: string, u: number, v: number, h: number, p: Paint | string = 'chip', z = 0.075) => e.decal(t, h, p, { parent: g, x: u, y: v, z });
  const outline = (u: number, v: number, w: number, h: number, p: Paint, z = 0.04) => {
    const out = e.group({ parent: g });
    const bar = (x: number, y: number, bw: number, bh: number) => e.box(bw, bh, 0.05, p, { parent: out, x, y: y - bh / 2, z, r: 0.005, shadow: false });
    bar(u, v + h / 2, w, 0.05);
    bar(u, v - h / 2, w, 0.05);
    bar(u - w / 2, v, 0.05, h);
    bar(u + w / 2, v, 0.05, h);
    return out;
  };
  return { rect, text, outline };
}

export const scene = defineScene<S>({
  model: 'browser-layers',
  init: (props) => ({ change: (['text', 'width', 'color', 'transform'] as Change[]).find((c) => c === props.change) ?? 'none' }),
  build(e) {
    const flat = e.narrow; // Màn hẹp: các tấm nằm ngang, xếp chồng, HTML ở trên cùng, điện thoại ở dưới.
    const must = (name: string) => {
      const o = e.node(name);
      if (!o) throw new Error(`Thiếu ${name} trong mô hình`);
      return o;
    };
    const parts: Record<string, THREE.Object3D> = {};
    const inner = {} as Record<Stage, THREE.Object3D>;
    const frames = {} as Record<Stage, THREE.Object3D>;
    const labelAt: Record<string, THREE.Vector3> = {};
    /** Mỗi mục: chọn hình theo thay đổi đang thử. */
    const looks: ((c: Change) => void)[] = [];
    const either = (on: (c: Change) => boolean, a: THREE.Object3D, b: THREE.Object3D) =>
      looks.push((c) => {
        a.visible = !on(c);
        b.visible = on(c);
      });

    // Tấm kính: trong suốt thì không đổ bóng. Chế độ tối cần đục hơn để chữ đậm còn đọc được.
    const clones = new Map<THREE.Material, THREE.Material>();
    e.gltf!.traverse((o) => {
      const m = o as THREE.Mesh;
      const src = m.isMesh ? (m.material as THREE.Material) : null;
      if (!src?.transparent) return;
      let glass = clones.get(src);
      if (!glass) {
        glass = e.keep(src.clone());
        glass.opacity = e.dark ? 0.82 : 0.6;
        glass.depthWrite = false;
        clones.set(src, glass);
      }
      m.material = glass;
      m.castShadow = false;
      m.userData.glass = true;
    });

    IDS.forEach((id, i) => {
      const g = must(`part:${id}`);
      const y = (5 - i) * RISE + 1.5;
      if (flat) {
        g.position.set(0, y, 0);
        g.rotation.x = -Math.PI / 2;
        must(`node:feet-${id}`).visible = false;
      }
      const body = must(`node:body-${id}`);
      parts[id] = g;
      inner[id] = body;
      frames[id] = must(`node:frame-${id}`);
      labelAt[id] = flat ? V(-2, y + 0.1, H / 2) : V((i - 2.5) * SLANT, LIFT + H / 2 + 0.3, (i - 2.5) * GAP);
      const { rect, text, outline } = pen(e, body);

      if (id === 'html') {
        text('<h1>Sân 1</h1>', -0.5, 1, 0.34);
        text('<button>Đặt sân</button>', 0, 0.4, 0.34);
        text('<div id="hop">', -0.5, -0.2, 0.34);
        either((c) => c === 'text', text('Xác nhận?', 0.1, -0.7, 0.34), text('Đặt 19:00 nhé?', 0.1, -0.7, 0.34, 'red'));
        text('</div>', -0.9, -1.15, 0.34);
      }
      if (id === 'dom') {
        const node = (t: string, u: number, v: number, p: Paint, w = 1.1) => {
          rect(u, v, w, 0.42, p);
          text(t, u, v, 0.27, p === 'ink' ? e.c.onInk : 'chip', 0.1);
        };
        for (const [a, b] of [[V(0, 1.05, 0.02), V(-1.3, 0.2, 0.02)], [V(0, 1.05, 0.02), V(0, 0.2, 0.02)], [V(0, 1.05, 0.02), V(1.3, 0.2, 0.02)], [V(1.3, 0.2, 0.02), V(1.3, -0.8, 0.02)]]) e.bar(a, b, 0.05, 'base3', body, 0.03);
        node('body', 0, 1.05, 'ink');
        node('h1', -1.3, 0.2, 'base2', 0.9);
        node('button', 0, 0.2, 'base2');
        node('div#hop', 1.3, 0.2, 'mark', 1.3);
        const plain = e.group({ parent: body });
        const fresh = e.group({ parent: body });
        for (const [group, p, t] of [[plain, 'base', '"Xác nhận?"'], [fresh, 'redSoft', '"Đặt 19:00 nhé?"']] as [THREE.Group, Paint, string][]) {
          e.box(1.6, 0.42, 0.05, p, { parent: group, x: 1.15, y: -1.01, z: 0.03, r: 0.015, shadow: false });
          e.decal(t, 0.25, 'chip', { parent: group, x: 1.15, y: -0.8, z: 0.1 });
        }
        either((c) => c === 'text', plain, fresh);
      }
      if (id === 'style') {
        const row = (v: number, p: Paint, t: string) => {
          rect(-1.6, v, 0.4, 0.34, p);
          text(t, 0.25, v, 0.29);
        };
        row(1, 'chip', 'h1 { font-size: 24px }');
        row(0.4, 'court', 'button { color: xanh }');
        const rows: [Change, Paint, string][] = [['none', 'mark', '#hop { nền: vàng }'], ['width', 'mark', '#hop { width: rộng hơn }'], ['color', 'courtSoft', '#hop { nền: xanh nhạt }'], ['transform', 'mark', '#hop { transform: dịch }']];
        for (const [when, p, t] of rows) {
          const r = e.group({ parent: body });
          e.box(0.4, 0.34, 0.05, p, { parent: r, x: -1.6, y: -0.37, z: 0.03, r: 0.015, shadow: false });
          e.decal(t, 0.29, 'chip', { parent: r, x: 0.25, y: -0.2, z: 0.075 });
          looks.push((c) => (r.visible = c === when || (when === 'none' && c === 'text')));
        }
        row(-0.8, 'base2', '.an { display: none }');
      }
      if (id === 'layout' || id === 'paint') {
        const solid = id === 'paint';
        if (solid) {
          rect(-0.95, 1, 1.7, 0.36, 'chip');
          rect(-1.2, 0.3, 1.2, 0.46, 'court');
          rect(0, -1.2, 3.6, 0.18, 'base');
          rect(0, -1.4, 2.6, 0.1, 'base');
        } else {
          outline(-0.95, 1, 1.7, 0.36, 'ink');
          outline(-1.2, 0.3, 1.2, 0.46, 'ink');
          outline(0, -1.2, 3.6, 0.3, 'ink');
          text('1,7 x 0,4', 0.7, 1, 0.24);
        }
        const box = (w: number, p: Paint, label: string) => {
          const b = e.group({ parent: body });
          if (solid) e.box(w, 0.9, 0.05, p, { parent: b, x: 0.5, y: -0.85, z: 0.07, r: 0.02, shadow: false });
          else pen(e, b).outline(0.5, -0.4, w, 0.9, 'red', 0.07);
          e.decal(label, 0.26, 'chip', { parent: b, x: 0.5, y: -0.4, z: 0.13 });
          return b;
        };
        const variants: [Change[], THREE.Object3D][] = [
          [['none', 'transform'], box(2, 'mark', 'Xác nhận?')],
          [['text'], box(2.4, 'mark', 'Đặt 19:00 nhé?')],
          [['width'], box(3, 'mark', 'Xác nhận?')],
          [['color'], box(2, solid ? 'courtSoft' : 'mark', 'Xác nhận?')],
        ];
        for (const [when, o] of variants) looks.push((c) => (o.visible = when.includes(c)));
      }
      if (id === 'composite') {
        rect(-0.95, 1, 1.7, 0.36, 'chip');
        rect(-1.2, 0.3, 1.2, 0.46, 'court');
        rect(0, -1.2, 3.6, 0.18, 'base');
        const modal = (w: number, p: Paint, label: string, shift: number) => {
          const m = e.group({ parent: body, x: shift, y: shift ? 0.35 : 0 });
          e.box(w, 1.05, 0.08, p, { parent: m, x: 0.4, y: -0.95, z: 0.7, r: 0.03 });
          e.decal(label, 0.27, 'chip', { parent: m, x: 0.4, y: -0.27, z: 0.76 });
          e.decal('z-index: 10', 0.23, 'chip', { parent: m, x: 0.4, y: -0.66, z: 0.76 });
          return m;
        };
        const variants: [Change, THREE.Object3D][] = [
          ['none', modal(2, 'mark', 'Xác nhận?', 0)],
          ['text', modal(2.4, 'mark', 'Đặt 19:00 nhé?', 0)],
          ['width', modal(3, 'mark', 'Xác nhận?', 0)],
          ['color', modal(2, 'courtSoft', 'Xác nhận?', 0)],
          ['transform', modal(2, 'mark', 'Xác nhận?', 0.55)],
        ];
        for (const [when, o] of variants) looks.push((c) => (o.visible = c === when));
      }
    });

    // Kính và chữ đều trong suốt: vẽ từng tấm từ xa tới gần, kính trước rồi tới chữ của chính nó, để kính không làm mờ chữ.
    IDS.forEach((id, i) => {
      const k = flat ? 5 - i : i;
      parts[id].traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) m.renderOrder = m.userData.glass ? 2 * k : 2 * k + 1;
      });
    });

    // Cuối ống là màn hình thật: laptop khi khung rộng, điện thoại khi khung hẹp.
    must(flat ? 'node:laptop' : 'node:phone').visible = false;
    must(flat ? 'node:rail-wide' : 'node:rail-narrow').visible = false;
    const screen = must(flat ? 'node:screen-phone' : 'node:screen-laptop');
    const page = pen(e, screen);
    page.text('Sân 1', -1.45, 0.62, 0.4);
    page.rect(-1.45, 0.08, 1.35, 0.46, 'court');
    page.text('Đặt sân', -1.45, 0.08, 0.27, e.paint.white);
    page.rect(0, -1.12, 4.1, 0.16, 'base');
    page.rect(-0.55, -1.34, 3, 0.1, 'base');
    const popups: [Change, number, Paint, string, number][] = [
      ['none', 2, 'mark', 'Xác nhận?', 0],
      ['text', 2.4, 'mark', 'Đặt 19:00 nhé?', 0],
      ['width', 3, 'mark', 'Xác nhận?', 0],
      ['color', 2, 'courtSoft', 'Xác nhận?', 0],
      ['transform', 2, 'mark', 'Xác nhận?', 0.5],
    ];
    for (const [when, w, p, label, shift] of popups) {
      const g = e.group({ parent: screen, x: shift, y: shift ? 0.3 : 0 });
      e.box(w, 0.9, 0.08, p, { parent: g, x: 0.45, y: -0.85, z: 0.14, r: 0.03, shadow: false });
      e.decal(label, 0.3, 'chip', { parent: g, x: 0.45, y: -0.4, z: 0.2 });
      looks.push((c) => (g.visible = c === when));
    }
    e.label('screen', 'Màn hình', flat ? V(-1.3, 0.35, 4.9) : V(5.4, 4.1, 9.3), { tone: 'ink' });

    const pipe: FlowHandle[] = e.flows(flat ? 'narrow' : 'wide').map((pts) => e.flow(pts, { color: 'court', width: 0.055, speed: 1.6 }));

    let framed = '';
    return {
      parts,
      labelAt,
      view: flat ? { az: 0, el: 40 } : { az: -50, el: 19 },
      minFocus: 4,
      views: flat ? undefined : Object.fromEntries(IDS.map((id) => [id, { az: -46, el: 14 }])),
      update(s) {
        for (const look of looks) look(s.change);
        const dirty = redo(s.change);
        const moved = framed !== s.change;
        framed = s.change;
        liveSegments(s.change).forEach((on, i) => {
          pipe[i]?.setOn(on);
          pipe[i]?.setColor(s.change === 'none' ? 'court' : 'mark');
        });
        for (const id of IDS) {
          const on = dirty.includes(id);
          frames[id].traverse((o) => {
            const m = o as THREE.Mesh;
            if (m.isMesh) m.material = e.mat(on ? 'red' : 'base3');
          });
          // Tầng phải làm lại nhô ra lần lượt, theo đúng thứ tự trình duyệt chạy.
          if (moved) e.to(inner[id], { z: on ? 0.28 : 0 }, 320, undefined, Math.max(0, dirty.indexOf(id)) * 260);
          e.flag(id, on ? `${NAMES[id]}: làm lại` : NAMES[id], on ? 'mark' : null);
        }
        e.invalidate();
      },
    };
  },
  status: (s) => {
    const n = redo(s.change).length;
    const text: Record<Change, string> = {
      none: 'Đổi một thứ trên hộp xác nhận. Đoán trước: tầng nào phải làm lại?',
      text: 'Đổi chữ sửa cây DOM. Chữ mới có thể dài hơn, nên phải tính bố cục, vẽ và ghép lại.',
      width: 'Đổi chiều rộng làm hộp đổi kích thước: tính lại bố cục, rồi vẽ, rồi ghép.',
      color: 'Đổi màu không làm hộp nào xê dịch: bỏ qua bố cục, chỉ vẽ lại và ghép.',
      transform: 'Hộp đã có lớp riêng, nên transform chỉ cần ghép lại. Đây là cách làm chuyển động mượt nhất.',
    };
    return {
      tone: s.change === 'transform' ? 'court' : 'mark',
      text: text[s.change],
      counters: [{ label: 'Tầng phải làm lại', value: `${n}/6`, tone: n > 2 ? 'red' : 'court' }],
    };
  },
  Actions: ({ s, set }) => (
    <Segmented<Change>
      label="Đổi gì trên hộp xác nhận?"
      value={s.change}
      onChange={(change) => set(() => ({ change }))}
      options={[
        { value: 'none', label: 'Chưa đổi' },
        { value: 'text', label: 'Đổi chữ' },
        { value: 'width', label: 'Đổi chiều rộng' },
        { value: 'color', label: 'Đổi màu' },
        { value: 'transform', label: 'Đổi transform' },
      ]}
    />
  ),
});
