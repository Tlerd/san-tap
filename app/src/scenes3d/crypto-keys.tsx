import React from 'react';
import { Segmented, Toggle, Txt } from '../ui';
import { THREE, V, type FlowHandle, type Paint } from './engine';
import {
  events,
  init,
  isSettled,
  statusOf,
  step,
  visualOf,
  type CryptoMode,
  type CryptoState,
  type ErasureMethod,
  type FileKind,
  type KeyPlace,
  type Primitive,
  type TokenKind,
  type UploadDefense,
  type VaultAction,
} from './logic/crypto-keys';
import { defineScene } from './types';

const ROUTES = [
  'sender-crypto',
  'crypto-db',
  'vault-crypto',
  'vault-db',
  'sender-storage',
  'crypto-storage',
  'db-attacker',
  'crypto-attacker',
] as const;

const TOKENS: TokenKind[] = ['plain', 'cipher', 'key', 'sig', 'file', 'alert'];

function paintObject(obj: THREE.Object3D, mat: THREE.Material) {
  obj.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).material = mat;
  });
}

function alongPolyline(pts: THREE.Vector3[], k: number): THREE.Vector3 {
  if (pts.length < 2) return pts[0]?.clone() ?? V();
  const lens = pts.slice(1).map((p, i) => Math.max(1e-4, p.distanceTo(pts[i])));
  let d = k * lens.reduce((a, b) => a + b, 0);
  let i = 0;
  while (i < lens.length - 1 && d > lens[i]) d -= lens[i++];
  return pts[i].clone().lerp(pts[i + 1], Math.min(1, d / lens[i]));
}

export const scene = defineScene<CryptoState>({
  model: 'crypto-keys',
  init,
  viewKey: (s) => `${s.mode}:${s.vaultAction}:${s.uploadDefense}`,
  reveal: (s, id) => {
    if (id === 'attacker') return { ...s, tamper: true };
    if (id === 'storage' && s.mode !== 'upload') return { ...s, mode: 'upload', pos: 0 };
    if (id === 'vault' && s.mode === 'upload') return { ...s, mode: 'vault', pos: 0 };
    return s;
  },
  build(e) {
    e.sheet(13.6, 9.6, { z: -0.1 });

    const must = (name: string) => {
      const o = e.node(name);
      if (!o) throw new Error(`Thiếu node ${name} trong mô hình crypto-keys`);
      return o;
    };

    const sender = must('part:sender');
    const crypto = must('part:crypto');
    const vault = must('part:vault');
    const db = must('part:db');
    const storage = must('part:storage');
    const attacker = must('part:attacker');

    const cryptoLamp = must('node:crypto-lamp');
    const vaultDoor = must('node:vault-door');
    const vaultDial = must('node:vault-dial');
    const kekV1 = must('node:kek-v1');
    const kekV2 = must('node:kek-v2');
    const recs = [0, 1, 2, 3].map((i) => must(`node:rec${i}`));
    const deks = [0, 1].map((i) => must(`node:dek-badge${i}`));
    const erasureLog = must('node:erasure-log');
    const scannerGate = must('node:scanner-gate');
    const signedUrl = must('node:signed-url');

    const tokens = Object.fromEntries(TOKENS.map((t) => [t, must(`node:item-${t}`)])) as Record<TokenKind, THREE.Object3D>;
    for (const o of Object.values(tokens)) o.visible = false;

    // Nhãn in thẳng lên các trạm chính
    e.decal('KMS', 0.34, 'white', { parent: vault, y: 1.87, z: 0.0, flat: true });
    e.decal('AES / HMAC', 0.22, 'white', { parent: crypto, y: 1.01, z: -0.56, flat: true });
    e.decal('SỔ XÓA', 0.16, 'ink', { parent: erasureLog, y: 0.44, z: 0.06 });

    const paths = new Map<string, THREE.Vector3[]>();
    const flowHandles = new Map<string, FlowHandle>();
    const traces = new Map<string, THREE.Object3D>();
    for (const r of ROUTES) {
      const line = e.flows(r)[0];
      if (!line) throw new Error(`Thiếu đường flow ${r} trong crypto-keys`);
      paths.set(r, line);
      const isBad = r.includes('attacker');
      flowHandles.set(r, e.flow(line, { color: isBad ? 'red' : 'mark', width: 0.085, speed: 1.6, on: false }));
      const t = e.node(`trace:${r}:0`);
      if (t) traces.set(r, t);
    }

    let lastAnimKey = '';

    return {
      parts: { sender, crypto, vault, db, storage, attacker },
      view: e.narrow ? { az: 16, el: 50 } : { az: 14, el: 40 },
      minFocus: 3.0,
      labelAt: {
        sender: V(-4.3, 1.75, 1.5),
        crypto: V(-0.6, 1.75, 1.5),
        vault: V(-3.2, 2.25, -2.2),
        db: V(1.2, 2.05, -2.1),
        storage: V(4.1, 1.85, 1.5),
        attacker: V(4.3, 1.85, -2.1),
      },
      home: () => new THREE.Box3(V(-5.8, 0, -3.7), V(5.8, 2.2, 3.6)),
      update(s, first) {
        const dur = first ? 0 : 480;
        const vis = visualOf(s);
        const list = events(s);
        const cur = s.pos > 0 ? list[Math.min(s.pos, list.length) - 1] : null;
        const settled = isSettled(s);

        // Kẻ gian hiện rõ khi kịch bản có tấn công hoặc rò rỉ
        attacker.visible = vis.showAttacker;
        for (const [r, t] of traces) {
          t.visible = vis.showAttacker || !r.includes('attacker');
        }

        // Cửa két KMS mở trượt sang trái + xoay núm khóa khi xoay khóa
        e.to(vaultDoor, vis.vaultDoorOpen ? { x: -1.18, y: 0.2, z: 0.78 } : { x: 0, y: 0.2, z: 0.78 }, dur);
        e.to(vaultDial, { ry: vis.kekV2Active ? Math.PI * 0.75 : 0 }, dur);
        kekV1.visible = true;
        kekV2.visible = vis.kekV2Active;

        // 4 bản ghi trong DB đổi màu theo trạng thái (an toàn / xoay khóa / bị lộ / đã xóa)
        recs.forEach((r, i) => {
          const tone = vis.records[i] ?? 'court';
          paintObject(r, e.mat(tone));
        });

        // DEK badge đổi sang mint khi đã gói lại bằng KEK v2
        deks.forEach((d) => {
          const paint: Paint = s.mode === 'vault' && s.vaultAction === 'rotate' && s.overlap && s.pos >= 2 ? 'mint' : s.keyPlace === 'with-db' && s.mode === 'vault' && s.pos >= 2 ? 'red' : 'mark';
          paintObject(d, e.mat(paint));
        });

        // Đèn trạng thái trên khối mật mã
        paintObject(cryptoLamp, e.mat(vis.lampTone));

        // Sổ xóa nổi lên khi ở chế độ dữ liệu cá nhân dùng sổ xóa
        erasureLog.visible = s.mode === 'privacy';
        e.to(erasureLog, { y: vis.showErasureLog ? 0.26 : 0.14, s: vis.showErasureLog ? 1.08 : 0.82 }, dur);

        // Cổng quét file & signed URL
        scannerGate.visible = s.mode !== 'upload' || vis.scannerActive;
        e.to(scannerGate, { y: vis.scannerActive ? 0.28 : 0.05 }, dur);
        signedUrl.visible = s.mode !== 'upload' || vis.signedUrlActive;

        // Dòng tín hiệu: dừng hẳn khi chưa chạy (pos=0) hoặc người học tắt công tắc; khi đã tới đích thì tốc độ = 0
        for (const [r, h] of flowHandles) {
          const active = !!cur && cur.route === r && s.flows;
          h.setOn(active);
          if (active) {
            h.setColor(cur.tone === 'red' ? 'red' : cur.tone === 'court' ? 'court' : 'mark');
            h.setSpeed(settled ? 0 : 1.7);
          }
        }

        // Vật bay trên đường đi của chặng hiện tại
        const animKey = `${s.mode}:${s.primitive}:${s.tamper}:${s.keyPlace}:${s.vaultAction}:${s.overlap}:${s.erasureMethod}:${s.restoreBackup}:${s.uploadDefense}:${s.fileKind}:${s.pos}`;
        if (animKey !== lastAnimKey) {
          lastAnimKey = animKey;
          for (const o of Object.values(tokens)) {
            e.kill(o);
            o.visible = false;
          }
          if (cur) {
            const raw = paths.get(cur.route);
            if (raw && raw.length >= 2) {
              const pts = cur.reverse ? [...raw].reverse() : raw;
              const tok = tokens[cur.token];
              tok.visible = true;
              tok.scale.setScalar(1.25);
              const place = (k: number) => {
                const p = alongPolyline(pts, k);
                tok.position.set(p.x, p.y + 0.35 + Math.sin(Math.PI * k) * 0.85, p.z);
              };
              place(0);
              e.animate(tok, 'move', first ? 0 : 820, place);
              const end = pts[pts.length - 1].clone().add(V(0, 1.35, 0));
              e.label('crypto-msg', cur.label, end, { prio: 9, tone: cur.tone });
            }
          } else {
            e.label('crypto-msg', null);
          }
        }

        e.invalidate();
      },
    };
  },
  sim: { step, ms: 1750, settled: isSettled },
  status: statusOf,
  Actions: ({ s, set }) => {
    const resetTo = (patch: Partial<CryptoState>) => set((v) => ({ ...v, ...patch, pos: 0 }));
    return (
      <>
        <Txt v="small" tone="muted">Chủ đề muốn thử</Txt>
        <Segmented<CryptoMode>
          label="Chủ đề muốn thử"
          value={s.mode}
          onChange={(mode) => resetTo({ mode })}
          options={[
            { value: 'crypto', label: 'Mật mã' },
            { value: 'vault', label: 'Kho khóa' },
            { value: 'privacy', label: 'Dữ liệu cá nhân' },
            { value: 'upload', label: 'Tải file' },
          ]}
        />
        {s.mode === 'crypto' ? (
          <>
            <Segmented<Primitive>
              label="Công cụ mật mã"
              value={s.primitive}
              onChange={(primitive) => resetTo({ primitive })}
              options={[
                { value: 'hash', label: 'SHA-256' },
                { value: 'hmac', label: 'HMAC' },
                { value: 'aead', label: 'AES-GCM' },
                { value: 'sign', label: 'Ed25519' },
              ]}
            />
            <Toggle label="Kẻ gian sửa nội dung trên đường đi" value={s.tamper} onChange={(tamper) => resetTo({ tamper })} />
          </>
        ) : null}
        {s.mode === 'vault' ? (
          <>
            <Segmented<VaultAction>
              label="Tình huống kho khóa"
              value={s.vaultAction}
              onChange={(vaultAction) => resetTo({ vaultAction })}
              options={[
                { value: 'breach', label: 'Lộ bản sao DB' },
                { value: 'rotate', label: 'Xoay khóa KEK' },
              ]}
            />
            {s.vaultAction === 'breach' ? (
              <Segmented<KeyPlace>
                label="Nơi cất master key"
                value={s.keyPlace}
                onChange={(keyPlace) => resetTo({ keyPlace })}
                options={[
                  { value: 'with-db', label: 'Chung DB (.env.bak)' },
                  { value: 'kms', label: 'Tách riêng trong KMS' },
                ]}
              />
            ) : (
              <Toggle label="Giữ hai khóa sống chung khi xoay" value={s.overlap} onChange={(overlap) => resetTo({ overlap })} />
            )}
          </>
        ) : null}
        {s.mode === 'privacy' ? (
          <>
            <Segmented<ErasureMethod>
              label="Cách xóa dữ liệu"
              value={s.erasureMethod}
              onChange={(erasureMethod) => resetTo({ erasureMethod })}
              options={[
                { value: 'soft-delete', label: 'Chỉ đánh dấu ẩn' },
                { value: 'erasure-log', label: 'Xóa + sổ xóa tách riêng' },
              ]}
            />
            <Toggle label="Khôi phục database từ backup đêm qua" value={s.restoreBackup} onChange={(restoreBackup) => resetTo({ restoreBackup })} />
          </>
        ) : null}
        {s.mode === 'upload' ? (
          <>
            <Segmented<UploadDefense>
              label="Lớp kiểm tải file"
              value={s.uploadDefense}
              onChange={(uploadDefense) => resetTo({ uploadDefense })}
              options={[
                { value: 'extension-only', label: 'Chỉ tin Content-Type' },
                { value: 'full-pipeline', label: 'Magic bytes + tách origin' },
              ]}
            />
            <Segmented<FileKind>
              label="File gửi lên"
              value={s.fileKind}
              onChange={(fileKind) => resetTo({ fileKind })}
              options={[
                { value: 'polyglot-html', label: 'san.html giả ảnh' },
                { value: 'photo', label: 'Ảnh sân hợp lệ' },
              ]}
            />
          </>
        ) : null}
        <Toggle label="Hiện dòng tín hiệu khi chạy" value={s.flows} onChange={(flows) => set((v) => ({ ...v, flows }))} />
      </>
    );
  },
});
