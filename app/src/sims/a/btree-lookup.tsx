import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import Svg, { Line, Rect, Text as SvgText } from 'react-native-svg';
import { Btn, Caption, Panel, Row, Txt } from '../../ui';
import { useTheme } from '../../theme';
import { Bar, Transport, useRun, useSvgText, Range } from './kit';
import { CLAUSES, KEYS_PER_PAGE, ROWS_PER_PAGE, buildTree, cost, indexUse, insertWrites, rowsFromSlider, search, type Node } from './btree-lookup.logic';

const W = 320;
const fmt = (n: number) => n.toLocaleString('vi-VN');

function layout(root: Node) {
  const pos = new Map<number, { x: number; y: number; w: number; node: Node }>();
  const leaves: Node[] = [];
  const collect = (n: Node) => (n.children.length ? n.children.forEach(collect) : leaves.push(n));
  collect(root);
  const slot = W / leaves.length;
  const place = (n: Node): number => {
    const x = n.children.length ? n.children.map(place).reduce((a, b) => a + b, 0) / n.children.length : (leaves.indexOf(n) + 0.5) * slot;
    pos.set(n.id, { x, y: (root.level - n.level) * 52 + 4, w: Math.min(slot - 4, 58), node: n });
    return x;
  };
  place(root);
  return pos;
}

export default function BtreeLookup() {
  const { c } = useTheme();
  const text = useSvgText();
  const [exp, setExp] = useState(5);
  const [size, setSize] = useState(12);
  const [target, setTarget] = useState(14);
  const [indexes, setIndexes] = useState(1);
  const [clause, setClause] = useState(0);
  const n = rowsFromSlider(exp);
  const { scan, index } = cost(n);
  const root = useMemo(() => buildTree(Array.from({ length: size }, (_, i) => (i + 1) * 2)), [size]);
  const wanted = Math.min(target, size * 2 + 1);
  const found = search(root, wanted);
  const run = useRun(found.compares.length + 1, `${size}-${wanted}`, 900);
  const cmp = run.i ? found.compares[run.i - 1] : null;
  const visited = new Set(found.compares.slice(0, run.i).map((x) => x.node));
  const pos = layout(root);
  const height = root.level * 52 + 34;
  const use = indexUse(CLAUSES[clause]);

  return (
    <View style={{ gap: 12 }}>
      <Panel>
        <Range label="Số dòng trong bảng booking" value={exp} min={1} max={7} step={0.1} onChange={setExp} format={() => `${fmt(n)} dòng`} />
        <Bar label="Đọc cả bảng (seq scan)" value={`${fmt(scan)} trang`} fraction={1} color={c.red} />
        <Bar label="Đi xuống B-tree rồi lấy dòng" value={`${index} trang`} fraction={index / Math.max(scan, index)} color={c.court} />
        <Txt v="small" tone="muted">
          Ví dụ: {ROWS_PER_PAGE} dòng mỗi trang bảng, {KEYS_PER_PAGE} khóa mỗi trang index, tìm đúng một dòng.
        </Txt>
      </Panel>
      <Caption>
        {scan <= index
          ? `Bảng chỉ ${scan} trang: đọc hết còn rẻ hơn đi qua index (${index} trang). Vì thế database có thể bỏ qua index ở bảng nhỏ.`
          : `Index đọc ${index} trang thay vì ${fmt(scan)}. Số dòng gấp 10 thì đọc cả bảng tốn gấp 10, còn cây chỉ thỉnh thoảng cao thêm một tầng.`}
      </Caption>
      <Panel>
        <Txt strong>Cây B+ nhỏ: tìm một khóa</Txt>
        <Range label="Số khóa trong cây" value={size} min={4} max={18} onChange={setSize} />
        <Range label="Khóa cần tìm (khóa có thật là số chẵn)" value={wanted} min={1} max={size * 2 + 1} onChange={setTarget} />
        <Transport run={run} />
        <Svg width="100%" viewBox={`0 0 ${W} ${height}`} style={{ aspectRatio: W / height }} accessibilityLabel={`Cây B+ có ${size} khóa`}>
          {[...pos.values()].flatMap((p) =>
            p.node.children.map((k) => {
              const q = pos.get(k.id)!;
              return <Line key={k.id} x1={p.x} y1={p.y + 24} x2={q.x} y2={q.y} stroke={visited.has(k.id) ? c.ink : c.line} strokeWidth={visited.has(k.id) ? 2.5 : 1} />;
            }),
          )}
          {[...pos.values()].map((p) => {
            const on = cmp?.node === p.node.id;
            return (
              <React.Fragment key={p.node.id}>
                <Rect x={p.x - p.w / 2} y={p.y} width={p.w} height={24} rx={3} fill={on ? c.markSoft : visited.has(p.node.id) ? c.inkSoft : c.sheet} stroke={visited.has(p.node.id) ? c.ink : c.line} strokeWidth={on ? 2.5 : 1} />
                <SvgText x={p.x} y={p.y + 16} textAnchor="middle" {...text} fontSize={p.w < 45 ? 9 : 11}>
                  {p.node.keys.join(' ')}
                </SvgText>
              </React.Fragment>
            );
          })}
        </Svg>
        <Caption tone={cmp && run.i === run.last ? (found.found ? 'court' : 'red') : 'mark'}>
          {cmp ? `${cmp.text}${run.i === run.last ? ` Đã đọc ${found.path.length} trang index, ${found.compares.length} phép so.` : ''}` : `Bấm Bước để so khóa ${wanted} từ gốc xuống lá.`}
        </Caption>
      </Panel>
      <Panel>
        <Txt strong>Index ghép (court_id, start_at)</Txt>
        <Row gap={6}>
          {CLAUSES.map((w, i) => (
            <Btn key={w.sql} small kind={i === clause ? 'primary' : 'outline'} label={w.sql} onPress={() => setClause(i)} />
          ))}
        </Row>
        <Caption tone={use.use === 'khong' ? 'red' : use.use === 'ca-hai' ? 'court' : 'mark'}>
          {`${use.use === 'khong' ? '✗ Không dùng được' : use.use === 'ca-hai' ? '✓ Dùng cả hai cột' : '◐ Chỉ cột đầu'}: ${use.why}`}
        </Caption>
      </Panel>
      <Panel>
        <Txt strong>Giá phải trả khi INSERT</Txt>
        <Range label="Số index trên bảng" value={indexes} min={0} max={5} onChange={setIndexes} />
        <Bar label="Trang phải ghi cho một dòng mới" value={`${insertWrites(indexes)} trang`} fraction={insertWrites(indexes) / 6} />
        <Txt v="small">
          Một trang bảng, cộng một trang lá cho mỗi index. Trang lá đầy thì còn phải tách đôi. Index nào không câu query nào dùng là chi phí thừa.
        </Txt>
      </Panel>
    </View>
  );
}
