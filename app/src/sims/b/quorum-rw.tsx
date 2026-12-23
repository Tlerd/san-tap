import React, { useState } from 'react';
import { Pressable } from 'react-native';
import { radius, space, toneColors, useTheme } from '../../theme';
import { Btn, Caption, Panel, Row, Txt, focusRing } from '../../ui';
import { Controls, Stat, Stats, useRunner, Slider } from './kit';
import { create, overlapGuaranteed, read, tolerance, write, type Node, type State } from './quorum-rw.logic.ts';

const NEXT: Record<Node, Node> = { up: 'stale', stale: 'down', down: 'up' };
const LABEL: Record<Node, string> = { up: 'chạy', stale: 'lỡ ghi', down: 'chết' };

export function QuorumRw() {
  const { c } = useTheme();
  const [n, setN] = useState(3);
  const [rq, setR] = useState(1);
  const [wq, setW] = useState(2);
  const [nodes, setNodes] = useState<Node[]>(Array(3).fill('up'));
  const [s, setS] = useState<State>(() => create(3));
  const r = Math.min(rq, n);
  const w = Math.min(wq, n);
  const resize = (v: number) => {
    runner.pause();
    setN(v);
    setNodes(Array(v).fill('up'));
    setS(create(v));
  };
  // One step is a write followed by a read.
  const runner = useRunner(
    (k) =>
      setS((x) => {
        for (let i = 0; i < k; i++) x = read(write(x, nodes, w), nodes, r);
        return x;
      }),
    { ms: 900, block: 20 },
  );
  const safe = overlapGuaranteed(n, r, w);
  const t = tolerance(n, r, w);
  const last = s.last;

  let text = 'Bấm vào node để đổi trạng thái. "Ghi rồi đọc" chọn ngẫu nhiên node trả lời.';
  if (last?.kind === 'write')
    text = last.ok ? `Ghi v${s.latest} thành công sau khi ${w} node xác nhận. Các node còn lại chưa kịp có bản này.` : `Ghi thất bại: chỉ node đang "chạy" nhận ghi, và không đủ ${w} node.`;
  else if (last?.kind === 'read')
    text = !last.ok
      ? `Đọc thất bại: không đủ ${r} node trả lời.`
      : last.stale
        ? `Đọc được v${last.value} trong khi bản mới nhất là v${s.latest}: ${r} node được hỏi không có node nào nhận lần ghi đó.`
        : `Đọc được v${last.value}, mới nhất. ${safe ? 'Vì R + W > N, tập đọc và tập ghi luôn chung ít nhất một node.' : 'Lần này may: tập đọc tình cờ chạm tập ghi.'}`;

  return (
    <Panel>
      <Slider label="N: số bản sao" min={1} max={7} value={n} onChange={resize} />
      <Slider label="W: số node phải xác nhận ghi" min={1} max={n} value={w} onChange={setW} />
      <Slider label="R: số node phải trả lời đọc" min={1} max={n} value={r} onChange={setR} />
      <Row>
        {nodes.map((st, i) => {
          const tone = toneColors(c, st === 'up' ? 'court' : st === 'stale' ? 'mark' : 'red');
          const picked = last?.nodes.includes(i);
          return (
            <Pressable
              key={i}
              accessibilityRole="button"
              accessibilityLabel={`Node ${i + 1}: ${LABEL[st]}, v${s.versions[i]}. Bấm để đổi trạng thái.`}
              onPress={() => setNodes((x) => x.map((v, j) => (j === i ? NEXT[v] : v)))}
              style={(p) => [
                { width: 76, padding: space.sm, borderRadius: radius.control, borderWidth: picked ? 4 : 1.5, borderStyle: st === 'down' ? 'dashed' : 'solid', borderColor: tone.fg, backgroundColor: tone.bg, alignItems: 'center' },
                focusRing(c.mark, (p as { focused?: boolean }).focused),
              ]}
            >
              <Txt v="small" strong>{`Node ${i + 1}`}</Txt>
              <Txt v="small">{LABEL[st]}</Txt>
              <Txt v="small">{`v${s.versions[i]}`}</Txt>
              <Txt v="small" tone="muted">{picked ? (last!.kind === 'write' ? 'vừa ghi' : 'vừa đọc') : ' '}</Txt>
            </Pressable>
          );
        })}
      </Row>
      <Row>
        <Btn small label="Ghi" onPress={() => setS((x) => write(x, nodes, w))} />
        <Btn small label="Đọc ngẫu nhiên" onPress={() => setS((x) => read(x, nodes, r))} />
        <Btn small label="Đọc xui nhất" onPress={() => setS((x) => read(x, nodes, r, true))} />
      </Row>
      <Controls runner={runner} stepLabel="Ghi rồi đọc" onReset={() => { setS(create(n)); setNodes(Array(n).fill('up')); }} />
      <Stats>
        <Stat label={`R + W = ${r + w}, N = ${n}`} value={safe ? 'chắc chắn chồng nhau' : 'có thể không chồng'} tone={safe ? 'court' : 'red'} />
        <Stat label="Ghi chịu được số node hỏng" value={String(t.write)} />
        <Stat label="Đọc chịu được số node hỏng" value={String(t.read)} />
        <Stat label="Lần đọc cũ / tổng lần đọc" value={`${s.staleReads} / ${s.reads}`} />
      </Stats>
      <Caption>{text}</Caption>
    </Panel>
  );
}
