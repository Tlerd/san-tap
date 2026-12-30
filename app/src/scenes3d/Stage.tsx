import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { font, radius, size, space, useReducedMotion, useTheme, toneColors } from '../theme';
import { Btn, Caption, Inline, Panel, Row, Segmented, Txt, focusRing } from '../ui';
import { textOf, type SceneText } from './content';
import { Engine, THREE, V, loadModel, peekModel } from './engine';
import type { Built, Counter, SceneDef, SceneProps } from './types';

type Tab = 'steps' | 'act' | 'parts';
type StageProps = SceneProps & { onFail: (note?: string) => void };
const cache = new WeakMap<object, React.ComponentType<StageProps>>();

/** Vỏ chung: khung 3D ở trên, ba cách học ở dưới. */
export function stageOf<S extends object>(def: SceneDef<S>): React.ComponentType<StageProps> {
  let C = cache.get(def);
  if (!C) {
    C = (p: StageProps) => <Stage key={p.id} def={def} {...p} />;
    cache.set(def, C);
  }
  return C;
}

export function Corner({ label, a11y, onPress }: { label: string; a11y: string; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={a11y}
      onPress={onPress}
      style={(s) => [
        { minWidth: 36, height: 36, paddingHorizontal: 8, borderRadius: radius.control, backgroundColor: c.sheet, borderWidth: 1, borderColor: c.line, alignItems: 'center', justifyContent: 'center', opacity: s.pressed ? 0.7 : 1 },
        focusRing(c.mark, (s as { focused?: boolean }).focused),
      ]}
    >
      <Text style={{ fontFamily: font.medium, fontSize: size.sm, color: c.text }}>{label}</Text>
    </Pressable>
  );
}

function Counters({ items }: { items: Counter[] }) {
  const { c } = useTheme();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: space.xl, rowGap: space.sm }}>
      {items.map((x) => (
        <View key={x.label} style={{ minWidth: 84 }}>
          <Text style={{ fontFamily: font.bold, fontSize: size.lg, color: x.tone ? toneColors(c, x.tone).fg : c.text }}>{x.value}</Text>
          <Text style={{ fontFamily: font.body, fontSize: size.xs, color: c.muted }}>{x.label}</Text>
        </View>
      ))}
    </View>
  );
}

function Stage<S extends object>({ def, id, props, height, onFail }: StageProps & { def: SceneDef<S> }) {
  const text = textOf(id) as SceneText;
  const { c, dark } = useTheme();
  const reduced = useReducedMotion();
  const host = useRef<HTMLDivElement | null>(null);
  const eng = useRef<Engine | null>(null);
  const built = useRef<Built<S> | null>(null);
  const homeBox = useRef(new THREE.Box3());
  const [ready, setReady] = useState(0);
  const cachedModel = def.model ? peekModel(def.model) : null;
  const [loadedModel, setLoadedModel] = useState<{ id: string; scene: THREE.Group } | null>(null);
  const modelScene = cachedModel ?? (loadedModel && loadedModel.id === def.model ? loadedModel.scene : null);
  const modelReady = !def.model || modelScene !== null;
  const [s, setS] = useState<S>(() => def.init(props ?? {}));
  const now = useRef(s);
  now.current = s;
  const focus = typeof props?.focus === 'string' && text.parts.some((p) => p.id === props.focus) ? (props.focus as string) : null;
  const [tab, setTab] = useState<Tab>(focus ? 'parts' : 'steps');
  const [stepNo, setStepNo] = useState(0);
  const [part, setPart] = useState<string | null>(focus);
  const [playing, setPlaying] = useState(false);
  const [wide, setWide] = useState(true);
  const live = useRef({ tab, onFail });
  live.current = { tab, onFail };

  // Tải file glTF (có bộ nhớ đệm) trước khi dựng cảnh.
  useEffect(() => {
    const mid = def.model;
    if (!mid || peekModel(mid)) return;
    let alive = true;
    loadModel(mid).then(
      (scene) => {
        if (alive) setLoadedModel({ id: mid, scene });
      },
      () => {
        if (alive) live.current.onFail('Không tải được mô hình 3D. Kiểm tra mạng rồi tải lại trang.');
      },
    );
    return () => {
      alive = false;
    };
  }, [def.model]);

  // Dựng cảnh. Đổi sáng/tối hoặc giảm chuyển động thì dựng lại, trạng thái vẫn ở React.
  useEffect(() => {
    if (!modelReady || !host.current) return;
    let e: Engine;
    try {
      const gltf = def.model && modelScene ? modelScene.clone(true) : null;
      e = new Engine(host.current, c, dark, !reduced, () => live.current.onFail(), gltf);
    } catch {
      live.current.onFail();
      return;
    }
    eng.current = e;
    const b = def.build(e, now.current);
    built.current = b;
    b.update(now.current, true);
    const all = e.boxOf(e.root);
    homeBox.current = all;
    e.fitLight(all);
    for (const p of text.parts) {
      const o = b.parts[p.id];
      if (!o) continue;
      o.userData.part = p.id;
      const box = e.boxOf(o);
      const origin = o.getWorldPosition(V());
      const spot = b.labelAt?.[p.id];
      if (spot) e.label(`part:${p.id}`, p.label.trim(), spot, { prio: 1, part: p.id, owner: o });
      else e.label(`part:${p.id}`, p.label.trim(), o, { dy: box.isEmpty() ? 0 : box.max.y - origin.y, prio: 1, part: p.id });
    }
    e.look(b.home?.(now.current) ?? all, b.homeView?.(now.current) ?? b.view, 0);
    e.onPick = (pid) => {
      if (!pid) return;
      if (live.current.tab === 'act' && def.pick) {
        const next = def.pick(now.current, pid);
        if (next) return change(() => next);
      }
      if (!text.parts.some((p) => p.id === pid)) return;
      setPart(pid);
      setTab('parts');
    };
    setWide(!e.narrow);
    setReady((n) => n + 1);
    return () => {
      eng.current = null;
      built.current = null;
      e.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dark, reduced, def, modelReady, modelScene]);

  useEffect(() => {
    if (ready) built.current?.update(s, false);
  }, [s, ready]);

  // Cảnh có nhiều khung nhìn (ví dụ mở nắp, đổi bảng) thì soi lại khi khung đổi.
  const viewKey = def.viewKey?.(s) ?? '';

  // Camera, vạch vàng, nhãn và gói tin theo bước hoặc bộ phận đang chọn.
  const show = useCallback(
    (dur?: number) => {
      const e = eng.current;
      const b = built.current;
      if (!e || !b) return;
      const step = tab === 'steps' ? text.steps[stepNo] : null;
      const ids = tab === 'parts' ? (part ? [part] : []) : (step?.focus ?? []);
      const objs = ids.map((i) => b.parts[i]).filter(Boolean);
      e.clearFly('step');
      e.setTrace(null);
      const on = new Set([...ids, ...(step?.path ?? [])]);
      for (const p of text.parts) e.labelState(`part:${p.id}`, { on: on.has(p.id) || !b.quiet?.includes(p.id), prio: ids.includes(p.id) ? 8 : on.has(p.id) ? 6 : 1, tone: ids.includes(p.id) ? 'mark' : 'plain' });
      e.mark(objs);
      const home = b.home?.(now.current) ?? homeBox.current;
      if (objs.length) {
        const box = e.boxOf(...objs);
        const sz = box.getSize(V());
        const min = b.minFocus ?? home.getSize(V()).length() * 0.28;
        box.expandByVector(V(Math.max(sz.x * 0.12, (min - sz.x) / 2), 0, Math.max(sz.z * 0.12, (min - sz.z) / 2)));
        box.max.y += Math.max(sz.y * 0.15, min * 0.08);
        e.look(box, (ids.length === 1 && b.views?.[ids[0]]) || b.view, dur);
      } else e.look(home, b.homeView?.(now.current) ?? b.view, dur);
      if (step?.path) {
        const pts = step.path.map((i) => b.anchors?.[i]?.clone() ?? top(e, b.parts[i]));
        const span = pts.slice(1).reduce((a, p, i) => a + p.distanceTo(pts[i]), 0);
        const dot = Math.max(0.018, Math.min(0.09, home.getSize(V()).length() * 0.005));
        e.setTrace(pts, dot);
        e.fly(pts, { key: 'step', size: dot * 4.5, ms: Math.min(5200, 1100 + (pts.length - 2) * 380 + span * 25), delay: dur === 0 ? 0 : 700 });
      }
    },
    [tab, stepNo, part, text, viewKey],
  );
  useEffect(() => {
    if (ready) show(ready === 1 && !focus ? 0 : undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [show, ready]);

  // Bước nào cần trạng thái riêng thì đặt trước khi soi.
  // Lần đầu mở cảnh, props của bài thắng: không đè bằng trạng thái của bước 1.
  const setKey = JSON.stringify(text.steps[stepNo]?.set ?? null);
  const firstSet = useRef(props != null && Object.keys(props).length > 0);
  useEffect(() => {
    if (firstSet.current) {
      firstSet.current = false;
      return;
    }
    if (tab === 'steps' && setKey !== 'null') {
      setPlaying(false);
      setS((v) => ({ ...v, ...(JSON.parse(setKey) as Partial<S>) }));
    }
  }, [tab, stepNo, setKey]);

  useEffect(() => {
    if (tab === 'parts' && part && def.reveal) setS((v) => def.reveal!(v, part));
  }, [tab, part, def]);

  const sim = def.sim;
  const settled = sim ? sim.settled(s) : true;
  useEffect(() => {
    if (!playing || !sim) return;
    const t = setInterval(() => {
      if (!document.hidden) setS((v) => sim.step(v));
    }, sim.ms);
    return () => clearInterval(t);
  }, [playing, sim]);
  useEffect(() => {
    if (playing && settled) setPlaying(false);
  }, [playing, settled]);

  const change = useCallback(
    (f: (v: S) => S) => {
      setS(f);
      if (sim?.auto) setPlaying(true);
    },
    [sim],
  );

  const step = text.steps[stepNo];
  const info = text.parts.find((p) => p.id === part);
  const status = def.status(s);
  const h = height ?? (wide ? 440 : 380);

  if (!modelReady) {
    return (
      <View style={{ height: height ?? 420, alignItems: 'center', justifyContent: 'center', backgroundColor: c.paper }}>
        <Txt v="small" tone="muted">Đang dựng cảnh 3D…</Txt>
      </View>
    );
  }

  return (
    <View style={{ gap: space.md }}>
      <View style={{ height: h, borderRadius: radius.sheet, borderWidth: 1, borderColor: c.grid, backgroundColor: c.paper, overflow: 'hidden' }}>
        {React.createElement('div', { ref: host, style: { position: 'absolute', inset: 0 }, role: 'img', 'aria-label': `${text.title}. ${text.hint.replace(/`/g, '')}` })}
        <View style={{ position: 'absolute', right: 8, bottom: 8, flexDirection: 'row', gap: 4 }}>
          <Corner label="+" a11y="Phóng to" onPress={() => eng.current?.zoom(0.75)} />
          <Corner label="−" a11y="Thu nhỏ" onPress={() => eng.current?.zoom(1.33)} />
          <Corner label="Góc đầu" a11y="Đưa camera về góc ban đầu" onPress={() => show(500)} />
        </View>
      </View>

      <Segmented<Tab>
        label="Cách xem"
        value={tab}
        onChange={(t) => {
          setTab(t);
          if (t !== 'act') setPlaying(false);
        }}
        options={[
          { value: 'steps', label: 'Từng bước' },
          { value: 'act', label: 'Thử thay đổi' },
          { value: 'parts', label: 'Bộ phận' },
        ]}
      />

      {tab === 'steps' && step ? (
        <Panel>
          <View accessibilityLiveRegion="polite" style={{ gap: 4, minHeight: wide ? 86 : 132 }}>
            <Txt v="h3">{`${stepNo + 1}/${text.steps.length}. ${step.title}`}</Txt>
            <Txt v="small"><Inline text={step.text} /></Txt>
          </View>
          <Row>
            <Btn small label="Trước" disabled={stepNo === 0} onPress={() => setStepNo(stepNo - 1)} />
            <Btn small kind="primary" label="Tiếp" disabled={stepNo === text.steps.length - 1} onPress={() => setStepNo(stepNo + 1)} />
            {step.path ? <Btn small kind="quiet" label="Xem lại gói tin" onPress={() => show(300)} /> : null}
          </Row>
        </Panel>
      ) : null}

      {tab === 'act' ? (
        <Panel>
          <def.Actions s={s} set={change} engine={() => eng.current} />
          {sim && (sim.shown?.(s) ?? true) ? (
            <Row>
              <Btn small kind="primary" label={playing ? 'Dừng' : 'Chạy'} onPress={() => {
                if (!playing && settled) setS((v) => sim.step(v));
                setPlaying(!playing);
              }} />
              <Btn small label="Một nhịp" disabled={playing} onPress={() => setS((v) => sim.step(v))} />
              <Btn small kind="quiet" label="Làm lại" onPress={() => {
                setPlaying(false);
                setS(def.init(props ?? {}));
              }} />
            </Row>
          ) : null}
          {status.counters ? <Counters items={status.counters} /> : null}
          <Caption tone={status.tone ?? 'mark'}>{status.text}</Caption>
        </Panel>
      ) : null}

      {tab === 'parts' ? (
        <Panel>
          <View accessibilityLiveRegion="polite" style={{ gap: 4 }}>
            {info ? (
              <>
                <Txt v="h3">{info.name}</Txt>
                <Txt v="small">{info.does}</Txt>
                <Txt v="small" strong>{`Nhớ: ${info.fact}`}</Txt>
              </>
            ) : (
              <Txt v="small" tone="muted">Bấm vào một bộ phận trong hình, hoặc chọn ở dưới.</Txt>
            )}
          </View>
          <Row gap={6}>
            {text.parts.map((p) => {
              const on = p.id === part;
              return (
                <Pressable
                  key={p.id}
                  accessibilityRole="button"
                  accessibilityLabel={p.name}
                  aria-pressed={on}
                  onPress={() => setPart(on ? null : p.id)}
                  style={(st) => [
                    { minHeight: 36, justifyContent: 'center', paddingHorizontal: 10, borderRadius: radius.control, borderWidth: 1, borderColor: on ? c.mark : c.line, backgroundColor: on ? c.markSoft : 'transparent' },
                    focusRing(c.mark, (st as { focused?: boolean }).focused),
                  ]}
                >
                  <Text style={{ fontFamily: on ? font.medium : font.body, fontSize: size.sm, color: on ? c.markText : c.text }}>{p.label.trim()}</Text>
                </Pressable>
              );
            })}
          </Row>
        </Panel>
      ) : null}
    </View>
  );
}

function top(e: Engine, o: THREE.Object3D | undefined): THREE.Vector3 {
  if (!o) return V();
  const b = e.boxOf(o);
  const m = b.getCenter(V());
  m.y = b.max.y + b.getSize(V()).length() * 0.06;
  return m;
}
