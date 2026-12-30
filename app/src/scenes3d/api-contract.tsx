import React from 'react';
import { Segmented } from '../ui';
import { V, type FlowHandle, type Paint } from './engine';
import { CASES, apiSettled, apiStep, caseOf, frames, type ApiMode, type ApiState, type Spot } from './logic/api-contract';
import { defineScene } from './types';

const MODES: { value: ApiMode; label: string }[] = [
  { value: 'rest', label: 'Mã trạng thái' },
  { value: 'screen', label: 'Màn hình' },
  { value: 'page', label: 'Phân trang' },
  { value: 'version', label: 'Đổi API' },
  { value: 'webhook', label: 'Webhook' },
  { value: 'graphql', label: 'GraphQL' },
  { value: 'idem', label: 'Gửi lại' },
  { value: 'guard', label: 'Đua nhau ghi' },
  { value: 'durable', label: 'Job bền' },
];
const AT: Record<Spot, [number, number, number]> = {
  client: [-5, 2.0, -0.1], old: [-5, 1.3, 2.9], server: [2, 3.3, 0], database: [5.2, 2.1, 0], table: [3, 0.6, 3], gateway: [5, 2.1, -3], contract: [-0.6, 2.4, -2.9],
};
const PAINT: Record<string, Paint> = { ink: 'ink', court: 'court', red: 'red', mark: 'mark' };

export const scene = defineScene<ApiState>({
  model: 'api-contract',
  init: (props) => ({ mode: MODES.some((m) => m.value === props.mode) ? (props.mode as ApiMode) : 'rest', case: typeof props.case === 'string' ? props.case : '', i: 0 }),
  sim: { step: apiStep, ms: 1700, settled: apiSettled },
  viewKey: (s) => `${s.mode}/${caseOf(s)}`,
  build(e) {
    e.sheet(13.5, 10, { y: -0.005, x: 0.2 });
    const must = (name: string) => {
      const o = e.node(name);
      if (!o) throw new Error(`Thiếu node ${name} trong mô hình`);
      return o;
    };
    const parts = {
      client: must('part:client'), old: must('part:old'), contract: must('part:contract'), server: must('part:server'),
      database: must('part:database'), table: must('part:table'), gateway: must('part:gateway'),
    };

    // Gói tin: một phong bì bay từ chỗ này tới chỗ kia.
    const packet = e.group();
    const body = e.box(0.78, 0.48, 0.56, 'ink', { parent: packet, y: -0.24, r: 0.08 });
    e.box(0.5, 0.04, 0.34, 'white', { parent: packet, y: 0.24, r: 0.01 });
    packet.visible = false;

    // Mỗi đường có hai chiều: xung chạy đúng hướng gói đi.
    const wire: Record<string, FlowHandle[]> = {};
    for (const [channel, color] of [['req', 'mark'], ['res', 'court'], ['old', 'violet'], ['db', 'mark'], ['table', 'violet'], ['ext', 'court']] as [string, Paint][]) {
      const pts = e.flows(channel)[0];
      if (!pts) continue;
      wire[channel] = [pts, [...pts].reverse()].map((p) => e.flow(p, { color, on: false, speed: 3, width: 0.06 }));
    }
    const all = Object.values(wire).flat();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const pulse = (on?: FlowHandle) => {
      clearTimeout(timer);
      for (const h of all) h.setOn(h === on);
      if (e.motion && on) timer = setTimeout(() => on.setOn(false), 1800);
    };
    const edge = (from: Spot, to: Spot): FlowHandle | undefined => {
      if (from === 'client') return wire.req?.[0];
      if (to === 'client') return wire.res?.[0];
      if (from === 'old') return wire.old?.[0];
      if (to === 'old') return wire.old?.[1];
      if (to === 'database') return wire.db?.[0];
      if (from === 'database') return wire.db?.[1];
      if (to === 'table') return wire.table?.[0];
      if (to === 'gateway') return wire.ext?.[0];
      if (from === 'gateway') return wire.ext?.[1];
      return undefined;
    };
    let last = '';

    return {
      parts,
      view: e.narrow ? { az: 6, el: 56 } : { az: 8, el: 44 },
      minFocus: 3,
      home: () => e.boxOf(...Object.values(parts).filter((o) => o.visible)),
      update(s, now) {
        const list = frames(s);
        const fr = s.i > 0 ? list[Math.min(s.i, list.length) - 1] : null;
        const used = new Set(list.flatMap((x) => [x.from, x.to]));
        const rows = (fr ?? list[0]).rows;
        const hasRows = list.some((x) => x.rows.length > 0);
        parts.client.visible = used.has('client');
        parts.old.visible = used.has('old');
        parts.contract.visible = used.has('contract');
        parts.gateway.visible = used.has('gateway');
        parts.database.visible = used.has('database');
        parts.table.visible = hasRows || used.has('table');
        for (const [name, on] of [['req', parts.client.visible], ['res', parts.client.visible], ['old', parts.old.visible], ['db', parts.database.visible], ['table', parts.table.visible], ['ext', parts.gateway.visible]] as [string, boolean][]) {
          const o = e.node(`trace:${name}:0`);
          if (o) o.visible = on;
        }
        e.flag('old', s.mode === 'guard' ? 'Job' : 'App cũ');
        if (rows.length) {
          e.label('row0', rows[0], V(3, 0.5, 2.25), { tone: 'ink', prio: 7 });
          e.label('row1', rows[1], V(3, 0.5, 3.45), { tone: fr?.tone === 'red' ? 'red' : 'plain', prio: 7 });
        } else {
          e.label('row0', null);
          e.label('row1', null);
        }

        const key = `${s.mode}/${caseOf(s)}/${s.i}`;
        if (key !== last) {
          last = key;
          e.kill(packet, 'move');
          if (!fr) {
            packet.visible = false;
            e.label('pkt', null);
            pulse();
          } else {
            const a = V(...AT[fr.from]);
            const b = V(...AT[fr.to]);
            const curve = e.arc(a, b, fr.from === fr.to ? 0 : 0.16);
            packet.visible = true;
            body.material = e.mat(PAINT[fr.tone]);
            e.label('pkt', null);
            e.label('pkt', fr.tag, packet, { dy: 0.3, tone: fr.tone === 'ink' ? 'ink' : fr.tone, prio: 9 });
            e.animate(packet, 'move', now ? 0 : 900, (k) => {
              packet.position.copy(curve.getPoint(k));
              if (fr.from === fr.to) packet.position.y += Math.sin(k * Math.PI) * 0.7;
            });
            pulse(now ? undefined : edge(fr.from, fr.to));
          }
        }
        e.invalidate();
      },
    };
  },
  status: (s) => {
    const list = frames(s);
    const fr = s.i > 0 ? list[Math.min(s.i, list.length) - 1] : null;
    const label = CASES[s.mode].find((c) => c.id === caseOf(s))!.label;
    return {
      text: fr ? fr.text.replace(/`/g, '') : `Tình huống "${label}". Bấm Một nhịp để theo từng gói tin.`,
      tone: fr?.tone === 'red' ? 'red' : fr?.tone === 'mark' ? 'mark' : 'court',
      counters: [{ label: 'Bước', value: `${Math.min(s.i, list.length)}/${list.length}` }],
    };
  },
  Actions: ({ s, set }) => (
    <>
      <Segmented<ApiMode> label="Chuyện muốn xem" value={s.mode} onChange={(mode) => set((v) => ({ ...v, mode, case: '', i: 0 }))} options={MODES} />
      <Segmented<string> label="Tình huống" value={caseOf(s)} onChange={(c) => set((v) => ({ ...v, case: c, i: 0 }))} options={CASES[s.mode].map((c) => ({ value: c.id, label: c.label }))} />
    </>
  ),
});
