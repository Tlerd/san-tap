import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { font, useReducedMotion, useTheme } from '../theme';
import { textOf } from './content';
import { Engine, Many, THREE, V, type Paint } from './engine';
import { litWindows } from './logic/tower';
import type { SceneProps } from './types';

type Track = { id: string; title: string; level?: string; pct?: number };
const W = 5.4;
const D = 3.6;
const FH = 1.16;
const WIN = 10;

const defaults = (): Track[] => textOf('tower')!.parts.map((p) => ({ id: p.id, title: p.name, pct: 0 }));
const shortOf = (t: Track) => textOf('tower')!.parts.find((p) => p.id === t.id)?.label ?? t.title;

type Prop = (e: Engine, g: THREE.Group) => void;
/** Đồ đạc của từng tầng, theo mã chặng học. */
const PROPS: Record<string, Prop> = {
  // Chip và RAM.
  'may-tinh': (e, g) => {
    e.box(3.4, 0.08, 1.9, 'board', { parent: g, x: -0.35, r: 0.02 });
    e.box(1, 0.16, 1, 'white', { parent: g, x: -1.2, y: 0.08, r: 0.04 });
    e.box(0.7, 0.1, 0.7, 'ink', { parent: g, x: -1.2, y: 0.24, r: 0.04 });
    for (let i = 0; i < 4; i++) e.box(0.09, 0.56, 1.5, 'violet', { parent: g, x: 0 + i * 0.3, y: 0.08, r: 0.02 });
    for (const x of [-1.2, -0.2, 0.6]) e.box(0.12, 0.03, 1.8, 'mint', { parent: g, x: x + 0.62, y: 0.07, r: 0.005 });
    e.box(0.7, 0.75, 0.7, 'base3', { parent: g, x: 1.95, z: -0.3, r: 0.06 });
    e.cyl(0.24, 0.05, 'chip', { parent: g, x: 1.95, y: 0.75, z: -0.3 });
  },
  // Khối đối tượng lắp vào nhau.
  'go-oop': (e, g) => {
    const block = (x: number, y: number, z: number, p: Paint, s = 0.56) => {
      const b = e.group({ parent: g, x, y, z });
      e.box(s, s, s, p, { parent: b, r: 0.07 });
      for (const dx of [-0.14, 0.14]) e.cyl(0.075, 0.08, p, { parent: b, x: dx, y: s, seg: 12 });
    };
    block(-1.7, 0, 0.1, 'ink');
    block(-1.1, 0, 0.1, 'violet');
    block(-1.4, 0.58, 0.1, 'mark', 0.5);
    block(0.3, 0, -0.3, 'court');
    block(0.95, 0, -0.3, 'ink');
    block(1.9, 0, 0.3, 'court');
    block(1.9, 0.58, 0.3, 'violet', 0.5);
    block(-0.35, 0, 0.8, 'mark', 0.46);
  },
  // Ba phòng.
  'web-mvc': (e, g) => {
    for (const x of [-0.85, 0.85]) e.box(0.08, 0.95, 2.6, 'white', { parent: g, x, z: -0.2, r: 0.02 });
    e.box(0.9, 0.42, 0.45, 'ink', { parent: g, x: -1.7, z: 0.1, r: 0.05 });
    e.box(0.5, 0.36, 0.05, 'chip', { parent: g, x: -1.7, y: 0.46, z: 0.05, r: 0.02 });
    e.cyl(0.42, 0.4, 'mark', { parent: g, seg: 24, z: 0.1 });
    e.arrow(V(-1.05, 0.25, 0.75), V(-0.5, 0.25, 0.4), 'red', 0.07, g);
    e.arrow(V(0.5, 0.25, 0.4), V(1.1, 0.25, 0.75), 'red', 0.07, g);
    e.box(0.95, 0.62, 0.07, 'chip', { parent: g, x: 1.75, y: 0.2, z: -0.3, r: 0.03 });
    e.box(0.82, 0.5, 0.03, 'courtSoft', { parent: g, x: 1.75, y: 0.26, z: -0.25, r: 0.01 });
    e.box(0.5, 0.2, 0.3, 'base3', { parent: g, x: 1.75, z: -0.3, r: 0.03 });
  },
  // Vòng lồng nhau.
  'to-chuc-code': (e, g) => {
    (['base2', 'inkSoft', 'violet', 'ink'] as Paint[]).forEach((p, i) => e.cyl(1.32 - i * 0.34, 0.12 + i * 0.13, p, { parent: g, x: -0.4, seg: 36 }));
    e.box(0.3, 0.26, 0.3, 'mark', { parent: g, x: -0.4, y: 0.51, r: 0.05 });
    for (let i = 0; i < 3; i++) e.box(0.75, 0.2, 0.55, (['court', 'mint', 'courtSoft'] as Paint[])[i], { parent: g, x: 1.85, y: i * 0.21, z: 0.1, r: 0.03 });
  },
  // Ống và van.
  'api-su-co': (e, g) => {
    const tube = (x: number, y: number, z: number, len: number, up = false, p: Paint = 'base3') => {
      const c = e.cyl(0.13, len, p, { parent: g, x, y: up ? y : y - len / 2, z, seg: 16 });
      if (!up) c.rotation.z = Math.PI / 2;
    };
    tube(0, 0.38, 0.5, 4.4);
    tube(0, 0.7, -0.4, 4.4, false, 'violet');
    tube(-1.1, 0.35, 0.5, 0.7, true);
    tube(1.3, 0, 0.5, 0.4, true);
    for (const [x, y, z, p] of [[-0.2, 0.38, 0.5, 'red'], [1.3, 0.7, -0.4, 'court']] as [number, number, number, Paint][]) {
      e.cyl(0.22, 0.24, 'chip', { parent: g, x, y: y - 0.12, z, seg: 16 });
      e.cyl(0.04, 0.3, 'chip', { parent: g, x, y: y + 0.05, z, seg: 8 });
      e.cyl(0.26, 0.07, p, { parent: g, x, y: y + 0.32, z, seg: 20 });
    }
    e.box(0.6, 0.5, 0.6, 'mark', { parent: g, x: -2, y: 0.12, z: 0.5, r: 0.08 });
  },
  // Container trên kệ.
  'docker-k8s-cloud': (e, g) => {
    for (const y of [0, 0.5]) e.box(4, 0.06, 1.1, 'chip', { parent: g, y, r: 0.01 });
    for (const x of [-1.95, 0, 1.95]) e.box(0.07, 1, 1.1, 'chip', { parent: g, x, r: 0.01 });
    const c: Paint[] = ['ink', 'court', 'mark', 'violet', 'court', 'ink', 'mint'];
    let i = 0;
    for (const y of [0.06, 0.56]) for (const x of [-1.45, -0.55, 0.5, 1.4]) {
      if (i === 5) { i++; continue; }
      const p = c[i++ % c.length];
      e.box(0.74, 0.36, 0.9, p, { parent: g, x, y, r: 0.03 });
      for (const dx of [-0.2, 0, 0.2]) e.box(0.04, 0.26, 0.03, 'white', { parent: g, x: x + dx, y: y + 0.05, z: 0.45, r: 0.005 });
    }
  },
  // Làn và cổng.
  'chiu-tai': (e, g) => {
    e.box(4.3, 0.04, 2.5, 'base3', { parent: g, z: 0, r: 0.01 });
    for (const z of [-0.42, 0.42]) for (let i = 0; i < 6; i++) e.box(0.42, 0.02, 0.06, 'mark', { parent: g, x: -1.85 + i * 0.72, y: 0.04, z, r: 0.005 });
    for (const z of [-0.84, 0, 0.84]) {
      e.box(0.16, 0.5, 0.16, 'ink', { parent: g, x: 0.55, y: 0.04, z: z - 0.32, r: 0.03 });
      const arm = e.box(0.07, 0.07, 0.62, z ? 'red' : 'court', { parent: g, x: 0.55, y: 0.42, z, r: 0.02 });
      if (!z) { arm.rotation.x = -1.1; arm.position.set(0.55, 0.72, -0.17); }
    }
    for (const [x, z] of [[-0.1, -0.84], [-0.6, -0.84], [-1.1, -0.84], [-0.3, 0], [1.5, 0], [-0.1, 0.84], [-0.7, 0.84]]) e.ball(0.17, x > 1 ? 'court' : 'white', { parent: g, x, y: 0.2, z });
  },
  // Các cụm dữ liệu nối nhau.
  'du-lieu-phan-tan': (e, g) => {
    const at = [V(-1.6, 0, 0.3), V(0.1, 0, -0.5), V(1.7, 0, 0.4)];
    at.forEach((p, i) => e.db(0.46, 0.78, i === 1 ? 'mark' : 'court', { parent: g, x: p.x, z: p.z }));
    for (const [a, b] of [[0, 1], [1, 2], [0, 2]]) e.bar(at[a].clone().setY(0.35), at[b].clone().setY(0.35), 0.1, 'ink', g, 0.1);
  },
  // Bảng đồ nghề và một nhánh commit.
  'cong-cu': (e, g) => {
    e.box(1.5, 0.85, 0.1, 'chip', { parent: g, x: -1.4, z: -0.4, r: 0.04 });
    for (const [y, w] of [[0.62, 0.9], [0.42, 0.6], [0.22, 1.1]]) e.box(w, 0.07, 0.03, 'mint', { parent: g, x: -2 + w / 2, y, z: -0.33, r: 0.01 });
    const commits = [V(0, 0.2, 0.4), V(0.7, 0.2, 0.4), V(1.4, 0.2, 0.4), V(2.1, 0.2, 0.4), V(1.05, 0.7, 0.4), V(1.75, 0.7, 0.4)];
    for (const [a, b] of [[0, 3], [1, 4], [4, 5], [5, 3]]) e.bar(commits[a], commits[b], 0.07, 'base3', g, 0.07);
    commits.forEach((p, i) => e.ball(0.15, i > 3 ? 'mark' : 'ink', { parent: g, x: p.x, y: p.y, z: p.z }));
  },
  // Cửa sổ trình duyệt với các khối bố cục.
  frontend: (e, g) => {
    e.box(3.2, 1, 0.1, 'chip', { parent: g, z: -0.3, r: 0.05 });
    e.box(3, 0.72, 0.04, 'white', { parent: g, y: 0.08, z: -0.22, r: 0.01 });
    for (const x of [-1.38, -1.2, -1.02]) e.ball(0.05, 'mark', { parent: g, x, y: 0.9, z: -0.22 });
    e.box(2.8, 0.14, 0.04, 'ink', { parent: g, y: 0.62, z: -0.18, r: 0.01 });
    e.box(0.8, 0.44, 0.04, 'base2', { parent: g, x: -1, y: 0.12, z: -0.18, r: 0.01 });
    for (const x of [0.05, 0.98]) e.box(0.82, 0.44, 0.04, 'courtSoft', { parent: g, x, y: 0.12, z: -0.18, r: 0.01 });
    e.box(0.55, 0.16, 0.3, 'mark', { parent: g, x: 1.2, z: 0.5, r: 0.06 });
  },
  // Kho dữ liệu lớn và cây chỉ mục.
  'co-so-du-lieu': (e, g) => {
    e.db(0.55, 0.95, 'violet', { parent: g, x: -1.5 });
    const nodes = [V(0.9, 0.85, 0.2), V(0.3, 0.48, 0.2), V(1.5, 0.48, 0.2), V(0, 0.12, 0.2), V(0.6, 0.12, 0.2), V(1.2, 0.12, 0.2), V(1.8, 0.12, 0.2)];
    for (const [a, b] of [[0, 1], [0, 2], [1, 3], [1, 4], [2, 5], [2, 6]]) e.bar(nodes[a], nodes[b], 0.05, 'base3', g, 0.05);
    nodes.forEach((p, i) => e.box(0.36, 0.2, 0.3, i === 0 || i === 2 || i === 5 ? 'mark' : 'court', { parent: g, x: p.x, y: p.y - 0.1, z: p.z, r: 0.04 }));
  },
  // Tường nhiều lớp đứng trước một ổ khoá.
  'bao-mat-ung-dung': (e, g) => {
    [-1.9, -1.25, -0.6].forEach((x, i) => e.box(0.2, 0.55 + i * 0.18, 1.7, (['base2', 'violet', 'ink'] as Paint[])[i], { parent: g, x, r: 0.05 }));
    e.box(0.85, 0.55, 0.45, 'mark', { parent: g, x: 0.9, r: 0.08 });
    for (const x of [0.68, 1.12]) e.box(0.1, 0.36, 0.1, 'base3', { parent: g, x, y: 0.5, r: 0.03 });
    e.box(0.54, 0.1, 0.1, 'base3', { parent: g, x: 0.9, y: 0.84, r: 0.03 });
    e.box(0.12, 0.18, 0.02, 'chip', { parent: g, x: 0.9, y: 0.18, z: 0.23, r: 0.005 });
  },
  // Bảng vẽ: ba hộp nối thành vòng phản hồi.
  'tu-duy-he-thong': (e, g) => {
    e.box(3.4, 1, 0.08, 'white', { parent: g, z: -0.5, r: 0.03 });
    const at = [V(-0.95, 0.25, -0.4), V(0, 0.78, -0.4), V(0.95, 0.25, -0.4)];
    for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) e.arrow(at[a].clone().lerp(at[b], 0.22), at[a].clone().lerp(at[b], 0.76), 'red', 0.05, g);
    at.forEach((p, i) => e.box(0.56, 0.3, 0.12, (['ink', 'court', 'mark'] as Paint[])[i], { parent: g, x: p.x, y: p.y - 0.15, z: p.z, r: 0.05 }));
  },
  // Mạng nơ-ron nhỏ và một cổng kiểm đầu ra.
  'ai-ung-dung': (e, g) => {
    const col = (x: number, n: number) => Array.from({ length: n }, (_, i) => V(x, 0.55 + (i - (n - 1) / 2) * 0.36, 0.2));
    const [a, b, d] = [col(-1.6, 3), col(-0.6, 2), col(0.4, 1)];
    for (const [from, to] of [[a, b], [b, d]]) for (const p of from) for (const q of to) e.bar(p, q, 0.03, 'base3', g, 0.03);
    for (const p of [...a, ...b, ...d]) e.ball(0.13, 'violet', { parent: g, x: p.x, y: p.y, z: p.z });
    for (const z of [-0.2, 0.6]) e.box(0.14, 0.95, 0.14, 'ink', { parent: g, x: 1.3, z, r: 0.03 });
    e.box(0.14, 0.14, 0.94, 'ink', { parent: g, x: 1.3, y: 0.95, z: 0.2, r: 0.03 });
    e.box(0.34, 0.34, 0.34, 'court', { parent: g, x: 1.95, y: 0.38, z: 0.2, r: 0.07 });
  },
  // Giá sách: mỗi cuốn là một case study, một cuốn đang mở.
  'case-study': (e, g) => {
    e.box(2.6, 0.08, 0.7, 'board', { parent: g, x: -0.4, y: 0.5, r: 0.02 });
    e.box(2.6, 0.08, 0.7, 'board', { parent: g, x: -0.4, r: 0.02 });
    [-1.5, -1.2, -0.9, -0.6, -0.3, 0, 0.3].forEach((x, i) => e.box(0.22, 0.4 - (i % 3) * 0.05, 0.5, (['court', 'violet', 'mark', 'ink'] as Paint[])[i % 4], { parent: g, x, y: 0.56, r: 0.03 }));
    for (const r of [-0.12, 0.12]) e.box(0.5, 0.04, 0.6, 'white', { parent: g, x: 1.5 + r * 2, y: 0.1, r: 0.01 });
  },
  // Sân đang dựng, có cần cẩu.
  'du-an': (e, g) => {
    e.box(2.4, 0.08, 1.6, 'board', { parent: g, x: -0.6, r: 0.02 });
    for (const x of [-1.6, -0.6, 0.4]) e.box(0.04, 0.02, 1.4, 'white', { parent: g, x, y: 0.08, r: 0.005 });
    e.box(0.16, 1, 0.16, 'mark', { parent: g, x: 1.5, r: 0.03 });
    e.box(1.7, 0.12, 0.12, 'mark', { parent: g, x: 0.85, y: 0.92, r: 0.02 });
    e.box(0.03, 0.4, 0.03, 'chip', { parent: g, x: 0.2, y: 0.52, r: 0.005 });
    e.box(0.36, 0.26, 0.36, 'ink', { parent: g, x: 0.2, y: 0.26, r: 0.04 });
  },
};

/** Ảnh ký hiệu của app: toà nhà cắt mở, mỗi chặng học một tầng. */
export function Tower({ props, height, onNavigate, onFail }: SceneProps & { onFail: () => void }) {
  const { c, dark } = useTheme();
  const reduced = useReducedMotion();
  const host = useRef<HTMLDivElement | null>(null);
  const eng = useRef<Engine | null>(null);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const wires = useRef<(HTMLDivElement | null)[]>([]);
  const lift = useRef<((id: string | null) => void) | null>(null);
  const [active, setActive] = useState<string | null>(null);
  const [narrow, setNarrow] = useState(false);
  const given = props?.tracks as Track[] | undefined;
  const tracks = given?.length ? given : defaults();
  const cb = useRef({ onNavigate, onFail });
  cb.current = { onNavigate, onFail };
  // Dựng lại khi dữ liệu đổi, không phải mỗi lần cha vẽ lại.
  const key = JSON.stringify(tracks.map((t) => [t.id, t.title, t.pct ?? 0]));

  useEffect(() => {
    if (!host.current) return;
    let e: Engine;
    try {
      e = new Engine(host.current, c, dark, !reduced, () => cb.current.onFail());
    } catch {
      cb.current.onFail();
      return;
    }
    eng.current = e;
    const n = tracks.length;
    e.sheet(11, 9);
    e.box(W + 1, 0.2, D + 1, 'base3', { r: 0.05 });
    const small = e.width < 620;
    setNarrow(small);

    const floors = tracks.map((t, i) => {
      const g = e.group({ y: 0.2 + i * FH, part: t.id });
      e.box(W, 0.14, D, 'white', { parent: g, r: 0.03 });
      e.box(W, FH - 0.14, 0.12, i % 2 ? 'base' : 'base2', { parent: g, y: 0.14, z: -D / 2 + 0.06, r: 0.01 });
      e.box(0.12, FH - 0.14, D, i % 2 ? 'base2' : 'base', { parent: g, x: -W / 2 + 0.06, y: 0.14, r: 0.01 });
      for (const [x, z] of [[W / 2 - 0.1, D / 2 - 0.1], [W / 2 - 0.1, -D / 2 + 0.16]]) e.box(0.13, FH - 0.14, 0.13, 'base3', { parent: g, x, z, y: 0.14, r: 0.02 });
      // Mặt tường bên trái nhìn từ ngoài: mười cửa sổ, sáng dần theo tiến độ.
      const wins = new Many(e, e.boxGeo(0.07, 0.42, 0.48, 0.02), WIN, { parent: g, shadow: false });
      const lit = litWindows(t.pct ?? 0, WIN);
      for (let k = 0; k < WIN; k++) wins.set(k, -W / 2 - 0.01, k < 5 ? 0.42 : 0.98, ((k % 5) - 2) * 0.66, k < lit ? 'mark' : dark ? 'chip' : 'base3');
      wins.done(WIN);
      const items = e.group({ parent: g, y: 0.14, z: 0.15 });
      // Đồ cao nhất phải lọt dưới trần tầng trên.
      items.scale.set(1, 0.86, 1);
      PROPS[t.id]?.(e, items);
      return g;
    });

    // Mái nhà là một sân cầu: app này lớn lên từ chuyện đặt sân.
    const roof = e.group({ y: 0.2 + n * FH });
    e.box(W, 0.16, D, 'white', { parent: roof, r: 0.03 });
    e.box(W - 0.5, 0.05, D - 0.5, 'board', { parent: roof, y: 0.16, r: 0.01 });
    const ln = (x: number, z: number, w: number, d: number) => e.box(w, 0.02, d, 'white', { parent: roof, x, z, y: 0.21, r: 0.002, shadow: false });
    const [cw, cd] = [W - 1.1, D - 1];
    ln(0, -cd / 2, cw, 0.05); ln(0, cd / 2, cw, 0.05); ln(-cw / 2, 0, 0.05, cd); ln(cw / 2, 0, 0.05, cd);
    ln(-cw / 4, 0, 0.05, cd); ln(cw / 4, 0, 0.05, cd); ln(0, 0, cw / 2, 0.05);
    for (const z of [-cd / 2 - 0.08, cd / 2 + 0.08]) e.cyl(0.045, 0.62, 'chip', { parent: roof, z, y: 0.2, seg: 8 });
    e.box(0.03, 0.34, cd + 0.16, 'mark', { parent: roof, y: 0.46, alpha: 0.85, r: 0.005 });
    e.ball(0.1, 'mark', { parent: roof, x: 0.9, y: 0.95, z: 0.3 });

    // Cây và ghế dưới sân.
    for (const [x, z, s] of [[-4.5, 0.6, 1], [-4.6, -2.2, 0.8], [-4.1, 2.9, 0.6], [-0.2, 3.7, 0.55]]) {
      const tree = e.group({ x, z });
      e.cyl(0.09 * s, 0.6 * s, 'base3', { parent: tree, seg: 8 });
      e.cyl(0.55 * s, 1.1 * s, 'leaf', { parent: tree, y: 0.45 * s, top: 0.04, seg: 7 });
      e.cyl(0.42 * s, 0.85 * s, 'leaf', { parent: tree, y: 1.05 * s, top: 0.02, seg: 7 });
      tree.userData.ghost = true;
    }
    const bench = e.group({ x: -1.6, z: 3.3 });
    e.box(1.2, 0.08, 0.36, 'mark', { parent: bench, y: 0.28, r: 0.03 });
    for (const x of [-0.45, 0.45]) e.box(0.08, 0.28, 0.3, 'chip', { parent: bench, x, r: 0.01 });

    const box = new THREE.Box3(V(-W / 2, -0.55, -D / 2), V(W / 2, 0.9 + n * FH, D / 2 + 0.6));
    e.fitLight(e.boxOf(e.root));
    // Chừa chỗ bên phải cho tên các tầng.
    const room = small ? 3.6 : 6.2;
    const view = box.clone();
    view.max.x += room;
    e.pad = 0.94;
    const AZ = small ? -30 : -34;
    e.look(view, { az: AZ, el: 15 }, 0);
    e.controls.enableRotate = false;

    let on: string | null = null;
    lift.current = (id) => {
      if (id === on) return;
      on = id;
      tracks.forEach((t, i) => e.to(floors[i], { z: t.id === id ? 0.95 : 0 }, 320));
    };
    e.onHover = (id) => setActive(tracks.some((t) => t.id === id) ? id : null);
    e.onPick = (id) => {
      if (id && tracks.some((t) => t.id === id)) cb.current.onNavigate?.(id);
    };

    // Cả toà nhà lắc rất chậm, nhãn bám theo.
    const edge = V();
    let base = -1;
    e.onFrame = (t) => {
      if (!reduced) {
        if (base < 0) base = t;
        e.root.rotation.y = Math.sin((t - base) / 4200) * 0.055;
      }
      e.root.updateMatrixWorld(true);
      const at = floors.map((g) => e.project(g.localToWorld(edge.set(W / 2 + 0.08, FH * 0.5, D / 2))));
      // Tên các tầng thẳng một cột, cách hẳn mép phải của toà nhà kể cả khi một tầng đang nhô ra.
      const reach = e.project(e.root.localToWorld(edge.set(W / 2 + 0.08, FH * n, D / 2 + 0.95)));
      const longest = Math.max(0, ...buttons.current.map((b) => b?.offsetWidth ?? 0));
      const col = Math.min(Math.max(reach?.x ?? 0, ...at.map((p) => p?.x ?? 0)) + (small ? 8 : 26), e.width - longest - 2);
      at.forEach((p, i) => {
        const el = buttons.current[i];
        const wire = wires.current[i];
        if (!el || !wire || !p) return;
        el.style.transform = `translate(${Math.round(col)}px, ${Math.round(p.y)}px) translateY(-50%)`;
        wire.style.transform = `translate(${Math.round(p.x)}px, ${Math.round(p.y)}px)`;
        wire.style.width = `${Math.max(0, Math.round(col) - Math.round(p.x))}px`;
      });
      return !reduced;
    };
    e.invalidate();
    return () => {
      eng.current = null;
      lift.current = null;
      e.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dark, reduced, key]);

  useEffect(() => lift.current?.(active), [active]);
  const setBtn = useCallback((i: number) => (el: HTMLButtonElement | null) => void (buttons.current[i] = el), []);

  return (
    <View style={{ height: height ?? 600, overflow: 'hidden' }}>
      {React.createElement('div', { ref: host, style: { position: 'absolute', inset: 0 } })}
      {tracks.map((t, i) =>
        React.createElement('div', {
          key: `w-${t.id}`,
          ref: (el: HTMLDivElement | null) => void (wires.current[i] = el),
          'aria-hidden': true,
          style: { position: 'absolute', left: 0, top: 0, height: active === t.id ? 2 : 1, background: active === t.id ? c.mark : c.muted, opacity: active === t.id ? 1 : 0.6, pointerEvents: 'none' },
        }),
      )}
      {tracks.map((t, i) => {
        const on = active === t.id;
        return React.createElement(
          'button',
          {
            key: t.id,
            ref: setBtn(i),
            type: 'button',
            'aria-label': `Tầng ${i + 1}: ${t.title}. ${t.level ? `Mức ${t.level}. ` : ''}Đã học ${Math.round(t.pct ?? 0)}%`,
            onClick: () => onNavigate?.(t.id),
            onMouseEnter: () => setActive(t.id),
            onMouseLeave: () => setActive(null),
            onFocus: () => setActive(t.id),
            onBlur: () => setActive(null),
            style: {
              position: 'absolute',
              left: 0,
              top: 0,
              margin: 0,
              padding: narrow ? '1px 6px' : '3px 10px',
              border: 'none',
              borderLeft: `2px solid ${on ? c.mark : 'transparent'}`,
              borderRadius: 0,
              background: on ? c.markSoft : 'transparent',
              color: on ? c.markText : c.text,
              fontFamily: on ? font.medium : font.body,
              fontSize: narrow ? 13 : 15.5,
              lineHeight: '20px',
              textAlign: 'left',
              whiteSpace: 'nowrap',
              cursor: 'pointer',
              outlineColor: c.mark,
            },
          },
          narrow ? shortOf(t) : t.title,
          !narrow && (t.pct ?? 0) > 0 ? React.createElement('span', { style: { color: on ? c.markText : c.muted, marginLeft: 8, fontSize: 13 } }, `${Math.round(t.pct!)}%`) : null,
        );
      })}
    </View>
  );
}
