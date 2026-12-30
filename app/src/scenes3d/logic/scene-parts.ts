/**
 * Ẩn hiện bộ phận theo chế độ của cảnh. Nhóm `part:<id>` luôn "visible" và có một điểm neo
 * trong suốt, để camera không bao giờ soi vào một hộp rỗng. Ẩn thì ẩn ruột và xoá chữ trên nhãn.
 */
import type { Engine, LabelTone, Paint, THREE } from '../engine';

type Spot = [number, number, number];
export type PartSpec = Record<string, { at: Spot; label: string }>;

export function partsKit(e: Engine, spec: PartSpec, extras: THREE.Object3D[] = []) {
  const parts: Record<string, THREE.Object3D> = {};
  const labelAt: Record<string, THREE.Vector3> = {};
  const content: THREE.Object3D[] = [];
  const own: Record<string, THREE.Object3D[]> = {};
  const want = new Map<string, { text: string; tone: LabelTone | null }>();
  let labelled = false;

  const must = (name: string) => {
    const o = e.node(name);
    if (!o) throw new Error(`Thiếu node ${name} trong mô hình`);
    return o;
  };
  e.root.updateMatrixWorld(true);
  for (const [id, p] of Object.entries(spec)) {
    const node = must(`part:${id}`);
    own[id] = [...node.children];
    content.push(...own[id]);
    const box = e.boxOf(node);
    const c = box.isEmpty() ? node.position.clone() : box.getCenter(node.position.clone());
    const anchor = e.box(0.05, 0.05, 0.05, 'base', { parent: node, x: c.x, y: c.y, z: c.z, alpha: 0, shadow: false });
    anchor.userData.anchor = true;
    parts[id] = node;
    labelAt[id] = c.clone().set(...p.at);
    want.set(id, { text: p.label, tone: null });
  }

  const apply = () => {
    for (const [id, w] of want) e.flag(id, w.text, w.tone);
  };

  return {
    parts,
    labelAt,
    must,
    /** Đặt trạng thái hiện/ẩn, chữ và màu báo động của một bộ phận. */
    show(id: string, on: boolean, text?: string, tone: LabelTone | null = null) {
      for (const o of own[id]) o.visible = on;
      want.set(id, { text: on ? (text ?? spec[id].label) : '', tone });
      if (labelled) e.flag(id, want.get(id)!.text, tone);
    },
    /** Gọi trong onFrame: nhãn chỉ được tạo sau lần update đầu tiên. */
    syncLabels() {
      if (labelled) return;
      labelled = true;
      apply();
    },
    home: () => e.boxOf(...content, ...extras),
  };
}

/** Dây dẫn `trace:<tên>` trong mô hình: ẩn khi đầu dây không còn trong cảnh. */
export function wire(e: Engine, name: string, on: boolean) {
  const o = e.node(`trace:${name}`);
  if (o) o.visible = on;
}

/** Sơn lại mọi mesh trong một nhóm; `null` trả về vật liệu gốc của mô hình. */
export function repaint(e: Engine, obj: THREE.Object3D, paint: Paint | null) {
  obj.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || o.userData.anchor) return;
    m.userData.base ??= m.material;
    m.material = paint ? e.mat(paint) : (m.userData.base as THREE.Material);
  });
}
