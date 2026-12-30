import React from 'react';
import { Segmented } from '../ui';
import { V, type FlowHandle, type Paint, type THREE } from './engine';
import { CASES, LEVELS, MODES, hops, initial, settled, stations, step, type Mode, type Screen, type State, type Station } from './logic/mvc-request.ts';
import { defineScene } from './types';

const IDS: Station[] = ['client', 'router', 'middleware', 'controller', 'service', 'model', 'database', 'view'];
const CABLES = ['client-router', 'router-controller', 'router-middleware', 'middleware-controller', 'controller-service', 'service-model', 'controller-model', 'model-database', 'controller-view', 'view-client', 'controller-client'];
const ONLY_IN: Partial<Record<Station, Mode>> = { service: 'layers', middleware: 'http', view: 'mvc' };

function cableShown(name: string, s: State): boolean {
  const here = stations(s);
  const [a, b] = name.split('-') as [Station, Station];
  if (name === 'router-middleware' || name === 'middleware-controller') return !!here.middleware;
  if (name === 'router-controller') return !!here.router && !!here.controller && !here.middleware;
  if (name === 'controller-model' && here.service) return false;
  if (name === 'controller-client' && here.view) return false;
  return !!here[a] && !!here[b];
}

export const scene = defineScene<State>({
  model: 'mvc-request',
  init: initial,
  viewKey: (s) => `${s.mode}${s.mode === 'test' ? s.level : ''}`,
  reveal: (s, id) => (stations(s)[id as Station] ? s : { ...s, mode: ONLY_IN[id as Station] ?? 'mvc', pick: 0, level: 0, i: 0 }),
  sim: { step, ms: 1300, settled },
  build(e) {
    e.sheet(12.5, 8.5, { y: -0.02 });
    const must = (name: string) => {
      const o = e.node(name);
      if (!o) throw new Error(`Thiếu node ${name} trong mô hình`);
      return o;
    };
    const parts = Object.fromEntries(IDS.map((id) => [id, must(`part:${id}`)])) as Record<Station, THREE.Object3D>;
    const arm = must('node:arm');
    const cables = CABLES.map((name) => ({ name, mesh: must(`trace:${name}:0`), pts: e.flows(name)[0] }));

    const at = (id: Station) => V(parts[id].position.x, 0.09, parts[id].position.z);
    const route = (a: Station, b: Station): THREE.Vector3[] => {
      const direct = cables.find((c) => c.name === `${a}-${b}`)?.pts;
      if (direct) return direct;
      const back = cables.find((c) => c.name === `${b}-${a}`)?.pts;
      if (back) return [...back].reverse();
      if (a === 'router' && b === 'controller') return [...route('router', 'middleware'), ...route('middleware', 'controller')];
      if (a === 'controller' && b === 'router') return [...route('router', 'controller')].reverse();
      return [at(a), at(b)];
    };
    const flows = new Map<string, FlowHandle>();
    const flowOf = (a: Station, b: Station) => {
      let f = flows.get(`${a}>${b}`);
      if (!f) flows.set(`${a}>${b}`, (f = e.flow(route(a, b), { color: 'mark', width: 0.09, speed: 2.2, on: false })));
      return f;
    };

    // Nội dung màn hình điện thoại cho bốn trạng thái.
    const phone = at('client');
    const screens = Object.fromEntries(
      (['idle', 'loading', 'data', 'empty', 'error'] as Screen[]).map((k) => [k, e.group({ x: phone.x, y: 0.32, z: phone.z })]),
    ) as Record<Screen, THREE.Group>;
    const screenBox = (w: number, d: number, p: Paint, z: number, parent: THREE.Object3D) => e.box(w, 0.04, d, p, { parent, z, r: 0.02, shadow: false });
    screenBox(0.9, 0.3, 'ink', -0.55, screens.idle);
    screenBox(0.9, 0.3, 'mark', 0.45, screens.idle);
    for (const z of [-0.45, 0, 0.45]) screenBox(0.9, 0.26, 'base2', z, screens.loading);
    for (const z of [-0.45, 0, 0.45]) screenBox(0.9, 0.3, 'court', z, screens.data);
    screenBox(0.5, 0.5, 'markSoft', -0.1, screens.empty);
    screenBox(0.6, 0.55, 'red', -0.3, screens.error);
    screenBox(0.8, 0.26, 'ink', 0.4, screens.error);

    let prev = '';
    return {
      parts,
      view: { az: e.narrow ? 0 : 10, el: 54 },
      minFocus: 4,
      labelAt: { middleware: V(-2.6, 0.1, -0.7) },
      home: (s) => e.boxOf(...IDS.filter((id) => stations(s)[id]).map((id) => parts[id])),
      update(s) {
        const here = stations(s);
        const list = hops(s);
        const i = Math.min(s.i, list.length - 1);
        const hop = list[i];
        for (const id of IDS) {
          parts[id].visible = !!here[id];
          if (here[id]) e.flag(id, here[id]!, id === hop.at ? (hop.tone ?? 'mark') : null);
        }
        for (const c of cables) c.mesh.visible = cableShown(c.name, s);

        const screen: Screen = s.mode === 'api' ? (hop.screen ?? 'loading') : hop.code ? (hop.code < 300 ? 'data' : 'error') : 'idle';
        for (const [k, g] of Object.entries(screens)) g.visible = !!here.client && s.mode !== 'test' && k === (s.mode === 'api' && i === 0 ? 'idle' : screen);

        const gate = list.findIndex((h) => h.at === 'middleware');
        const open = gate >= 0 && i > gate && list[gate].tone !== 'red';
        const from = arm.rotation.x;
        e.animate(arm, 'open', 300, (k) => {
          arm.rotation.x = from + ((open ? -1.2 : 0) - from) * k;
        });

        for (const f of flows.values()) f.setOn(false);
        const prevAt = i > 0 ? list[i - 1].at : hop.at;
        if (prevAt !== hop.at) {
          const f = flowOf(prevAt, hop.at);
          f.setOn(true);
          f.setColor(hop.tone === 'red' ? 'red' : 'mark');
        }
        const key = `${s.mode}/${s.pick}/${s.level}/${i}`;
        if (key !== prev) {
          prev = key;
          e.clearFly('pkt');
          if (prevAt !== hop.at) {
            const pts = route(prevAt, hop.at).map((p) => V(p.x, 0.45, p.z));
            e.fly(pts, { key: 'pkt', ball: true, size: 0.34, ms: 900, lift: 0, keep: true, paint: hop.tone === 'red' ? 'red' : 'mark' });
          }
        }
        e.invalidate();
      },
    };
  },
  status: (s) => {
    const list = hops(s);
    const i = Math.min(s.i, list.length - 1);
    const hop = list[i];
    const counters = [{ label: 'Chặng', value: `${i + 1}/${list.length}` }];
    if (hop.code) counters.push({ label: 'Status code', value: `${hop.code}` });
    return { text: hop.text, tone: hop.tone ?? 'mark', counters };
  },
  Actions: ({ s, set }) => (
    <>
      <Segmented<Mode> label="Cách chia" value={s.mode} onChange={(mode) => set(() => initial({ mode }))} options={MODES} />
      {s.mode === 'test' ? <Segmented label="Tầng test" value={String(s.level)} onChange={(l) => set((v) => ({ ...v, level: Number(l), i: 0 }))} options={LEVELS.map((label, n) => ({ value: String(n), label }))} /> : null}
      <Segmented label={s.mode === 'test' ? 'Lỗi đang ẩn trong code' : 'Tình huống'} value={String(s.pick)} onChange={(p) => set((v) => ({ ...v, pick: Number(p), i: 0 }))} options={CASES[s.mode].map((label, n) => ({ value: String(n), label }))} />
    </>
  ),
});
