import React from 'react';
import { Segmented, Toggle, Txt } from '../ui';
import { THREE, V, type FlowHandle } from './engine';
import {
  init,
  isSettled,
  pipeSteps,
  statusOf,
  step,
  visualOf,
  type DeployStrategy,
  type DockerChange,
  type PipeMode,
  type PipeState,
  type SupplyThreat,
  type TfChange,
} from './logic/delivery-pipeline';
import { defineScene } from './types';

const ROUTES = ['src-build', 'build-ci', 'ci-reg', 'reg-cloud', 'tf-cloud', 'cloud-tf'] as const;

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

export const scene = defineScene<PipeState>({
  model: 'delivery-pipeline',
  init,
  viewKey: (s) => s.mode,
  reveal: (s, id) => {
    if (id === 'terraform' && s.mode !== 'terraform') return { ...s, mode: 'terraform', pos: 0 };
    if (id === 'builder' && s.mode === 'terraform') return { ...s, mode: 'dockerfile', pos: 0 };
    return s;
  },
  build(e) {
    e.sheet(14.0, 9.4, { z: -0.2 });

    const must = (name: string) => {
      const o = e.node(name);
      if (!o) throw new Error(`Thiếu node ${name} trong mô hình delivery-pipeline`);
      return o;
    };

    const source = must('part:source');
    const builder = must('part:builder');
    const ci = must('part:ci');
    const registry = must('part:registry');
    const terraform = must('part:terraform');
    const cloud = must('part:cloud');

    const layers = [0, 1, 2, 3, 4].map((i) => must(`node:layer${i}`));
    const slimStage = must('node:slim-stage');
    const signStamp = must('node:sign-stamp');
    const artifactBox = must('node:artifact-box');
    const artifactSeal = must('node:artifact-seal');
    const stateLock = must('node:state-lock');
    const revV1 = must('node:rev-v1');
    const revV2 = must('node:rev-v2');
    const prodDb = must('node:prod-db');
    const dbGuard = must('node:db-guard');
    const pkgToken = must('node:pkg-token');
    const pkgAlert = must('node:pkg-alert');

    pkgToken.visible = false;
    pkgAlert.visible = false;

    e.decal('CI / SLSA', 0.22, 'white', { parent: ci, y: 1.74, z: 0.68, flat: true });
    e.decal('TF STATE', 0.2, 'white', { parent: terraform, x: -0.52, y: 0.96, z: 0.34, flat: true });
    e.decal('v1', 0.24, 'white', { parent: revV1, y: 0.9, flat: true });
    e.decal('v2', 0.24, 'white', { parent: revV2, y: 0.9, flat: true });

    const paths = new Map<string, THREE.Vector3[]>();
    const flowHandles = new Map<string, FlowHandle>();
    for (const r of ROUTES) {
      const line = e.flows(r)[0];
      if (!line) throw new Error(`Thiếu đường flow ${r} trong delivery-pipeline`);
      paths.set(r, line);
      flowHandles.set(r, e.flow(line, { color: r.includes('tf') ? 'violet' : 'mark', width: 0.085, speed: 1.7, on: false }));
    }

    let lastAnimKey = '';

    return {
      parts: { source, builder, ci, registry, terraform, cloud },
      view: e.narrow ? { az: 16, el: 52 } : { az: 14, el: 40 },
      minFocus: 3.0,
      labelAt: {
        source: V(-4.8, 1.65, 1.5),
        builder: V(-1.7, 2.05, 1.5),
        ci: V(1.5, 2.05, 1.5),
        registry: V(1.5, 1.8, -2.1),
        terraform: V(-3.2, 1.9, -2.1),
        cloud: V(4.6, 1.7, -0.2),
      },
      home: () => new THREE.Box3(V(-6.1, 0, -3.7), V(6.1, 2.1, 3.0)),
      update(s, first) {
        const dur = first ? 0 : 450;
        const vis = visualOf(s);
        const list = pipeSteps(s);
        const cur = s.pos > 0 ? list[Math.min(s.pos, list.length) - 1] : null;
        const settled = isSettled(s);

        // 5 tầng Dockerfile: xanh lá = giữ từ cache, vàng = phải build lại
        layers.forEach((ln, i) => {
          const st = vis.layers[i] ?? 'cache';
          paintObject(ln, e.mat(st === 'rebuilt' ? 'mark' : 'court'));
          e.to(ln, { y: 0.3 + i * 0.26 + (st === 'rebuilt' ? 0.05 : 0) }, dur);
        });

        // Multi-stage distroless image gọn bên cạnh
        slimStage.visible = vis.showSlim;
        e.to(slimStage, { s: vis.showSlim ? 1.0 : 0.01 }, dur);

        // Piston đóng dấu SLSA hạ xuống khi ký chứng nhận
        e.to(signStamp, { y: vis.stampDown ? 0.56 : 1.02 }, dur);

        // Artifact trong registry & con dấu chứng nhận
        paintObject(artifactBox, e.mat(vis.artifactTone));
        artifactSeal.visible = vis.sealVisible;

        // Khóa remote state của Terraform
        e.to(stateLock, { y: vis.stateLocked ? 1.38 : 1.24, s: vis.stateLocked ? 1.15 : 1.0 }, dur);

        // Revision v1, v2, Database và khung bảo vệ prevent_destroy
        paintObject(revV1, e.mat(vis.v1Tone));
        paintObject(revV2, e.mat(vis.v2Tone));
        paintObject(prodDb, e.mat(vis.dbTone));
        dbGuard.visible = vis.dbGuardVisible;
        e.to(dbGuard, { s: vis.dbGuardVisible ? 1.0 : 0.01 }, dur);

        // Dòng tín hiệu chỉ chạy khi đang ở chặng hoạt động và công tắc bật; dừng khi settled
        for (const [r, h] of flowHandles) {
          const active = !!cur && cur.route === r && s.flows;
          h.setOn(active);
          if (active) {
            h.setColor(cur.tone === 'red' ? 'red' : cur.tone === 'court' ? 'court' : r.includes('tf') ? 'violet' : 'mark');
            h.setSpeed(settled ? 0 : 1.8);
          }
        }

        const animKey = `${s.mode}:${s.change}:${s.orderOptimized}:${s.multiStage}:${s.strategy}:${s.expandContract}:${s.threat}:${s.verifyAll}:${s.tfChange}:${s.preventDestroy}:${s.pos}`;
        if (animKey !== lastAnimKey) {
          lastAnimKey = animKey;
          e.kill(pkgToken);
          e.kill(pkgAlert);
          pkgToken.visible = false;
          pkgAlert.visible = false;
          if (cur) {
            const raw = paths.get(cur.route);
            if (raw && raw.length >= 2) {
              const pts = cur.reverse ? [...raw].reverse() : raw;
              const tok = cur.alert ? pkgAlert : pkgToken;
              tok.visible = true;
              tok.scale.setScalar(1.25);
              const place = (k: number) => {
                const p = alongPolyline(pts, k);
                tok.position.set(p.x, p.y + 0.35 + Math.sin(Math.PI * k) * 0.85, p.z);
              };
              place(0);
              e.animate(tok, 'move', first ? 0 : 820, place);
              const end = pts[pts.length - 1].clone().add(V(0, 1.35, 0));
              e.label('pipe-msg', cur.label, end, { prio: 9, tone: cur.tone });
            }
          } else {
            e.label('pipe-msg', null);
          }
        }

        e.invalidate();
      },
    };
  },
  sim: { step, ms: 1700, settled: isSettled },
  status: statusOf,
  Actions: ({ s, set }) => {
    const resetTo = (patch: Partial<PipeState>) => set((v) => ({ ...v, ...patch, pos: 0 }));
    return (
      <>
        <Txt v="small" tone="muted">Giai đoạn muốn xem</Txt>
        <Segmented<PipeMode>
          label="Giai đoạn muốn xem"
          value={s.mode}
          onChange={(mode) => resetTo({ mode })}
          options={[
            { value: 'dockerfile', label: 'Dockerfile' },
            { value: 'cicd', label: 'CI/CD' },
            { value: 'supply', label: 'Chuỗi cung ứng' },
            { value: 'terraform', label: 'Terraform IaC' },
          ]}
        />
        {s.mode === 'dockerfile' ? (
          <>
            <Segmented<DockerChange>
              label="Thứ vừa thay đổi"
              value={s.change}
              onChange={(change) => resetTo({ change })}
              options={[
                { value: 'code', label: 'Sửa 1 dòng .go' },
                { value: 'deps', label: 'Đổi go.mod' },
                { value: 'base', label: 'Đổi base image' },
              ]}
            />
            <Toggle label="Tách COPY go.mod trước COPY . . (giữ cache)" value={s.orderOptimized} onChange={(orderOptimized) => resetTo({ orderOptimized })} />
            <Toggle label="Bật multi-stage (chỉ giữ binary trên distroless)" value={s.multiStage} onChange={(multiStage) => resetTo({ multiStage })} />
          </>
        ) : null}
        {s.mode === 'cicd' ? (
          <>
            <Segmented<DeployStrategy>
              label="Tình huống triển khai"
              value={s.strategy}
              onChange={(strategy) => resetTo({ strategy })}
              options={[
                { value: 'rollback', label: 'Rollback về v1' },
                { value: 'canary', label: 'Canary 5% sang v2' },
              ]}
            />
            <Toggle label="Dùng expand-contract giữ schema tương thích cả v1 & v2" value={s.expandContract} onChange={(expandContract) => resetTo({ expandContract })} />
          </>
        ) : null}
        {s.mode === 'supply' ? (
          <>
            <Segmented<SupplyThreat>
              label="Rủi ro chuỗi cung ứng"
              value={s.threat}
              onChange={(threat) => resetTo({ threat })}
              options={[
                { value: 'tampered-artifact', label: 'Tráo image trong kho' },
                { value: 'install-script', label: 'Install script độc' },
              ]}
            />
            <Toggle label="Khóa lockfile, chặn install script và kiểm chữ ký SLSA" value={s.verifyAll} onChange={(verifyAll) => resetTo({ verifyAll })} />
          </>
        ) : null}
        {s.mode === 'terraform' ? (
          <>
            <Segmented<TfChange>
              label="Thay đổi hạ tầng"
              value={s.tfChange}
              onChange={(tfChange) => resetTo({ tfChange })}
              options={[
                { value: 'region-replace', label: 'Đổi region (-/+)' },
                { value: 'tier-inplace', label: 'Đổi tier (~)' },
                { value: 'console-drift', label: 'Chỉnh tay trên console' },
              ]}
            />
            <Toggle label="Bật prevent_destroy và deletion_protection" value={s.preventDestroy} onChange={(preventDestroy) => resetTo({ preventDestroy })} />
          </>
        ) : null}
        <Toggle label="Hiện dòng tín hiệu khi chạy" value={s.flows} onChange={(flows) => set((v) => ({ ...v, flows }))} />
      </>
    );
  },
});
