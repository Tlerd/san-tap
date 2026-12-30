import React from 'react';
import { Text, View } from 'react-native';
import { font, radius, size, space, useTheme } from '../theme';
import { Segmented, Toggle } from '../ui';
import { V, palette, type FlowHandle, type Paint, type THREE } from './engine';
import { CPU_MS, TASKS, speedup, wallMs, type Work } from './logic/cpu';
import { boardFlowProfile, type BoardChannel } from './logic/flow';
import { defineScene } from './types';

type S = { open: boolean; work: Work; cores: 1 | 2 | 4; flows: boolean };
const INNER = ['core', 'l1', 'l2', 'l3'];

const CHANNELS: { id: BoardChannel; label: string; paint: Paint; width: number }[] = [
  { id: 'mem', label: 'Bus bộ nhớ', paint: 'violet', width: 0.044 },
  { id: 'pcie-gpu', label: 'PCIe tới GPU', paint: 'ink', width: 0.046 },
  { id: 'pcie-ssd', label: 'PCIe tới SSD', paint: 'mint', width: 0.044 },
  { id: 'net', label: 'Mạng', paint: 'mark', width: 0.046 },
  { id: 'power', label: 'Nguồn', paint: 'red', width: 0.056 },
];

function firstMesh(obj: THREE.Object3D | null): THREE.Mesh | null {
  let hit: THREE.Mesh | null = null;
  obj?.traverse((o) => {
    if (!hit && (o as THREE.Mesh).isMesh) hit = o as THREE.Mesh;
  });
  return hit;
}

function FlowLegend() {
  const { c, dark } = useTheme();
  const colors = palette(c, dark);
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: space.md, rowGap: space.xs }}>
      {CHANNELS.map((ch) => (
        <View key={ch.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <View style={{ width: 10, height: 10, borderRadius: radius.pill, backgroundColor: colors[ch.paint] }} />
          <Text style={{ fontFamily: font.body, fontSize: size.xs, color: c.muted }}>{ch.label}</Text>
        </View>
      ))}
    </View>
  );
}

export const scene = defineScene<S>({
  model: 'computer-anatomy',
  init: () => ({ open: false, work: 'cpu', cores: 1, flows: true }),
  viewKey: (s) => String(s.open),
  reveal: (s, id) => (INNER.includes(id) ? { ...s, open: true } : s),
  build(e) {
    e.sheet(15, 11, { y: -0.26 });

    const must = (name: string) => {
      const o = e.node(name);
      if (!o) throw new Error(`Thiếu node ${name} trong mô hình`);
      return o;
    };

    const cpu = must('part:cpu');
    const ram = must('part:ram');
    const ssd = must('part:ssd');
    const nic = must('part:nic');
    const gpu = must('part:gpu');
    const power = must('part:power');
    const l3 = must('part:l3');
    const l1 = must('part:l1');
    const l2 = must('part:l2');
    const inner = must('node:inner');
    const lid = must('node:lid');
    const fan0 = must('node:fan0');
    const fan1 = must('node:fan1');

    const coreNodes = [0, 1, 2, 3].map((i) => must(`node:core${i}`));
    const coreMeshes = coreNodes.map((n) => firstMesh(n));
    // Giữ đúng vật liệu gốc (PBR của glTF) cho nhân đang chạy và đổi sang xám cho nhân nghỉ.
    const activeCoreMat = coreMeshes[0]?.material ?? e.mat('ink');
    const idleCoreMat = e.mat('base3');

    // Chữ in trên nắp CPU và SSD, vẽ bằng decal sắc nét.
    e.decal('CPU', 0.68, 'ink', { parent: lid, y: 0.266, z: 0.42, flat: true });
    e.decal('SSD', 0.25, 'white', { parent: ssd, x: 0.32, y: 0.296, flat: true });

    // Tạo dòng tín hiệu từ các đường flow:<kênh>:<n> trong file glTF.
    const handles: Record<BoardChannel, FlowHandle[]> = {
      mem: [],
      'pcie-gpu': [],
      'pcie-ssd': [],
      net: [],
      power: [],
    };
    for (const ch of CHANNELS) {
      const lines = e.flows(ch.id);
      handles[ch.id] = lines.map((pts) =>
        e.flow(pts, { color: ch.paint, width: ch.width, speed: 1.5, on: true }),
      );
    }

    let gpuFlowOn = true;
    e.onFrame = (_now, dt) => {
      if (!e.motion || !gpuFlowOn) return false;
      const spin = (dt / 1000) * 1.9;
      fan0.rotation.y += spin;
      fan1.rotation.y -= spin;
      return true;
    };

    return {
      parts: { cpu, ram, ssd, nic, gpu, power, l3, core: coreNodes[2], l1, l2 },
      view: e.narrow ? { az: 28, el: 52 } : { az: 22, el: 42 },
      minFocus: 2.6,
      labelAt: {
        cpu: V(-3.1, 0.35, -2.35),
        ssd: V(-3.3, 0.35, 3.1),
        power: V(-4.75, 0.72, -3.0),
      },
      update(s, now) {
        const dur = now ? 0 : 700;
        inner.visible = true;
        e.to(lid, s.open ? { x: -2.95, y: 0.02, z: 1.2 } : { x: 0, y: 0.26, z: 0 }, dur, () => {
          inner.visible = s.open;
          e.invalidate();
        });
        coreMeshes.forEach((m, i) => {
          if (m) m.material = i < s.cores ? activeCoreMat : idleCoreMat;
        });

        const profile = boardFlowProfile(s.flows, s.work, s.cores);
        for (const ch of CHANNELS) {
          const p = profile[ch.id];
          handles[ch.id].forEach((h, i) => {
            const on = p.on && i < p.lanes;
            h.setOn(on);
            if (on) h.setSpeed(p.speed);
          });
        }
        gpuFlowOn = profile['pcie-gpu'].on;
        e.invalidate();
      },
    };
  },
  status: (s) => {
    const x = speedup(s.work, s.cores);
    return {
      text:
        s.work === 'cpu'
          ? s.cores === 1
            ? `Việc tính toán giữ nhân suốt ${CPU_MS.cpu} ms. Một nhân phải làm lần lượt cả ${TASKS} việc. Thử thêm nhân.`
            : `Việc tính toán giữ nhân suốt 100 ms. Chia cho ${s.cores} nhân thì nhanh gấp ${x} lần.`
          : `Mỗi việc chỉ tính ${CPU_MS.io} ms rồi chờ database 95 ms. Một nhân đã lo được cả ${TASKS} việc, nên thêm nhân gần như không nhanh hơn.`,
      tone: s.work === 'io' && s.cores > 1 ? 'mark' : 'court',
      counters: [
        { label: `${TASKS} việc xong sau`, value: `${wallMs(s.work, s.cores)} ms` },
        { label: 'Nhanh hơn 1 nhân', value: `${x.toLocaleString('vi-VN', { maximumFractionDigits: 2 })} lần` },
      ],
    };
  },
  Actions: ({ s, set }) => (
    <>
      <Toggle label="Mở nắp CPU để thấy nhân và cache" value={s.open} onChange={(open) => set((v) => ({ ...v, open }))} />
      <Toggle label="Hiện dòng tín hiệu" value={s.flows} onChange={(flows) => set((v) => ({ ...v, flows }))} />
      <Segmented<Work> label="Loại việc" value={s.work} onChange={(work) => set((v) => ({ ...v, work }))} options={[{ value: 'cpu', label: 'Tính toán' }, { value: 'io', label: 'Chờ database' }]} />
      <Segmented label="Số nhân dùng" value={String(s.cores)} onChange={(n) => set((v) => ({ ...v, open: true, cores: Number(n) as S['cores'] }))} options={['1', '2', '4'].map((value) => ({ value, label: `${value} nhân` }))} />
      <FlowLegend />
    </>
  ),
});
