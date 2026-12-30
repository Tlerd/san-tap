import React from 'react';
import { Segmented, Toggle, Txt } from '../ui';
import { THREE, V, type FlowHandle } from './engine';
import {
  gatesOf,
  hops,
  init,
  isSettled,
  statusOf,
  step,
  type ApiFlaw,
  type AttackMode,
  type AttackState,
  type CsrfReqKind,
  type InjectVector,
  type PayloadKind,
  type SameSiteOpt,
  type XssSink,
} from './logic/attack-paths';
import { defineScene } from './types';

const ROUTES = [
  'atk-gw',
  'gw-api',
  'api-interp',
  'interp-victim',
  'atk-browser',
  'browser-gw',
  'browser-victim',
  'api-victim',
] as const;

const PAYLOADS: PayloadKind[] = ['bad', 'safe', 'blocked', 'preflight'];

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

export const scene = defineScene<AttackState>({
  model: 'attack-paths',
  init,
  viewKey: (s) => s.mode,
  reveal: (s, id) => {
    if (id === 'browser' && s.mode !== 'xss' && s.mode !== 'csrf') return { ...s, mode: 'xss', pos: 0 };
    if (id === 'interpreter' && s.mode !== 'injection') return { ...s, mode: 'injection', pos: 0 };
    return s;
  },
  build(e) {
    e.sheet(13.8, 9.4, { z: 0.0 });

    const must = (name: string) => {
      const o = e.node(name);
      if (!o) throw new Error(`Thiếu node ${name} trong mô hình attack-paths`);
      return o;
    };

    const attacker = must('part:attacker');
    const browser = must('part:browser');
    const gateway = must('part:gateway');
    const api = must('part:api');
    const interpreter = must('part:interpreter');
    const victim = must('part:victim');

    const gateCsp = must('node:gate-csp');
    const gateOrigin = must('node:gate-origin');
    const gateDto = must('node:gate-dto');
    const gateParam = must('node:gate-param');
    const beacon = must('node:breach-beacon');
    const cookieJar = must('node:cookie-jar');

    const payloads = Object.fromEntries(PAYLOADS.map((p) => [p, must(`node:payload-${p}`)])) as Record<PayloadKind, THREE.Object3D>;
    for (const o of Object.values(payloads)) o.visible = false;

    e.decal('CORS / CSRF', 0.22, 'white', { parent: gateway, y: 1.83, flat: true });
    e.decal('API', 0.28, 'white', { parent: api, x: 0.12, y: 1.71, flat: true });
    e.decal('SQL / FS', 0.22, 'white', { parent: interpreter, x: -0.16, y: 1.32, z: -0.42, flat: true });

    const paths = new Map<string, THREE.Vector3[]>();
    const flowHandles = new Map<string, FlowHandle>();
    for (const r of ROUTES) {
      const line = e.flows(r)[0];
      if (!line) throw new Error(`Thiếu đường flow ${r} trong attack-paths`);
      paths.set(r, line);
      flowHandles.set(r, e.flow(line, { color: 'red', width: 0.085, speed: 1.7, on: false }));
    }

    let lastAnimKey = '';

    return {
      parts: { attacker, browser, gateway, api, interpreter, victim },
      view: e.narrow ? { az: 12, el: 52 } : { az: 10, el: 40 },
      minFocus: 3.0,
      labelAt: {
        attacker: V(-4.9, 2.0, 0.0),
        browser: V(-1.7, 1.9, 2.2),
        gateway: V(-1.6, 2.1, -1.9),
        api: V(1.6, 2.0, -0.2),
        interpreter: V(4.8, 1.85, -1.8),
        victim: V(4.8, 1.85, 2.0),
      },
      home: () => new THREE.Box3(V(-6.1, 0, -3.4), V(6.0, 2.1, 3.5)),
      update(s, first) {
        const dur = first ? 0 : 420;
        const g = gatesOf(s);
        const list = hops(s);
        const cur = s.pos > 0 ? list[Math.min(s.pos, list.length) - 1] : null;
        const settled = isSettled(s);

        // 4 lớp chắn vật lý: dựng đứng màu xanh khi bật, hạ sát nền màu xám khi tắt
        const setGate = (node: THREE.Object3D, up: boolean) => {
          e.to(node, { y: up ? 0.16 : 0.02, s: up ? 1.0 : 0.25 }, dur);
          paintObject(node, e.mat(up ? 'court' : 'base3'));
        };
        setGate(gateCsp, g.cspUp);
        setGate(gateOrigin, g.originUp);
        setGate(gateDto, g.dtoUp);
        setGate(gateParam, g.paramUp);

        // Hũ cookie nổi bật khi đang ở chế độ CSRF
        e.to(cookieJar, { y: s.mode === 'csrf' && s.samesite === 'none' ? 0.32 : 0.16 }, dur);
        paintObject(cookieJar, e.mat(s.mode === 'csrf' && s.samesite === 'lax' ? 'court' : 'mark'));

        // Đèn báo đích cuối: đỏ nếu bị chọc thủng, xanh nếu an toàn
        paintObject(beacon, e.mat(g.breached ? 'red' : 'court'));
        e.to(beacon, { s: g.breached ? 1.25 : 1.0 }, dur);

        // Dòng tín hiệu chỉ chạy khi đang đi qua chặng đó và người học bật công tắc; dừng chuyển động khi đã settled
        for (const [r, h] of flowHandles) {
          const active = !!cur && cur.route === r && s.flows;
          h.setOn(active);
          if (active) {
            h.setColor(cur.tone === 'red' ? 'red' : cur.tone === 'court' ? 'court' : 'mark');
            h.setSpeed(settled ? 0 : 1.8);
          }
        }

        const animKey = `${s.mode}:${s.vector}:${s.separate}:${s.allowlist}:${s.sink}:${s.encode}:${s.csp}:${s.reqKind}:${s.samesite}:${s.csrfGuard}:${s.flaw}:${s.dtoStrict}:${s.pos}`;
        if (animKey !== lastAnimKey) {
          lastAnimKey = animKey;
          for (const o of Object.values(payloads)) {
            e.kill(o);
            o.visible = false;
          }
          if (cur) {
            const raw = paths.get(cur.route);
            if (raw && raw.length >= 2) {
              const pts = cur.reverse ? [...raw].reverse() : raw;
              const tok = payloads[cur.payload];
              tok.visible = true;
              tok.scale.setScalar(1.25);
              const place = (k: number) => {
                const p = alongPolyline(pts, k);
                tok.position.set(p.x, p.y + 0.35 + Math.sin(Math.PI * k) * 0.8, p.z);
              };
              place(0);
              e.animate(tok, 'move', first ? 0 : 800, place);
              const end = pts[pts.length - 1].clone().add(V(0, 1.35, 0));
              e.label('attack-msg', cur.label, end, { prio: 9, tone: cur.tone });
            }
          } else {
            e.label('attack-msg', null);
          }
        }

        e.invalidate();
      },
    };
  },
  sim: { step, ms: 1650, settled: isSettled },
  status: statusOf,
  Actions: ({ s, set }) => {
    const resetTo = (patch: Partial<AttackState>) => set((v) => ({ ...v, ...patch, pos: 0 }));
    return (
      <>
        <Txt v="small" tone="muted">Kiểu tấn công</Txt>
        <Segmented<AttackMode>
          label="Kiểu tấn công"
          value={s.mode}
          onChange={(mode) => resetTo({ mode })}
          options={[
            { value: 'injection', label: 'Injection' },
            { value: 'xss', label: 'XSS & CSP' },
            { value: 'csrf', label: 'CORS & CSRF' },
            { value: 'api', label: 'Bảo mật API' },
          ]}
        />
        {s.mode === 'injection' ? (
          <>
            <Segmented<InjectVector>
              label="Bộ thông dịch đích"
              value={s.vector}
              onChange={(vector) => resetTo({ vector })}
              options={[
                { value: 'path', label: 'Đường dẫn (..)' },
                { value: 'sql', label: 'Câu lệnh SQL' },
                { value: 'cmd', label: 'Lệnh shell' },
              ]}
            />
            <Toggle label="Tách dữ liệu khỏi lệnh (tham số / os.OpenInRoot / exec)" value={s.separate} onChange={(separate) => resetTo({ separate })} />
            <Toggle label="Kiểm đầu vào theo danh sách cho phép tại API" value={s.allowlist} onChange={(allowlist) => resetTo({ allowlist })} />
          </>
        ) : null}
        {s.mode === 'xss' ? (
          <>
            <Segmented<XssSink>
              label="Chỗ đặt dữ liệu"
              value={s.sink}
              onChange={(sink) => resetTo({ sink })}
              options={[
                { value: 'innerHTML', label: 'innerHTML (onerror)' },
                { value: 'href', label: 'href (javascript:)' },
              ]}
            />
            <Toggle label="Mã hóa đầu ra đúng ngữ cảnh / chỉ nhận http(s)" value={s.encode} onChange={(encode) => resetTo({ encode })} />
            <Toggle label="Bật CSP script-src 'self' / nonce dự phòng" value={s.csp} onChange={(csp) => resetTo({ csp })} />
          </>
        ) : null}
        {s.mode === 'csrf' ? (
          <>
            <Segmented<CsrfReqKind>
              label="Loại request từ trang lạ"
              value={s.reqKind}
              onChange={(reqKind) => resetTo({ reqKind })}
              options={[
                { value: 'form-post', label: 'Form POST (đơn giản)' },
                { value: 'json-post', label: 'JSON POST (preflight)' },
              ]}
            />
            <Segmented<SameSiteOpt>
              label="Cờ cookie SameSite"
              value={s.samesite}
              onChange={(samesite) => resetTo({ samesite })}
              options={[
                { value: 'none', label: 'SameSite=None' },
                { value: 'lax', label: 'SameSite=Lax' },
              ]}
            />
            <Toggle label="Kiểm Sec-Fetch-Site / Origin + token CSRF" value={s.csrfGuard} onChange={(csrfGuard) => resetTo({ csrfGuard })} />
          </>
        ) : null}
        {s.mode === 'api' ? (
          <>
            <Segmented<ApiFlaw>
              label="Lỗ hổng API"
              value={s.flaw}
              onChange={(flaw) => resetTo({ flaw })}
              options={[
                { value: 'mass-assign', label: 'Sửa giá (API3)' },
                { value: 'bola', label: 'Xem đơn khác (API1)' },
                { value: 'no-limit', label: 'Không trần limit (API4)' },
              ]}
            />
            <Toggle label="DTO liệt kê trường + DisallowUnknownFields + kiểm chủ + trần" value={s.dtoStrict} onChange={(dtoStrict) => resetTo({ dtoStrict })} />
          </>
        ) : null}
        <Toggle label="Hiện dòng tín hiệu khi chạy" value={s.flows} onChange={(flows) => set((v) => ({ ...v, flows }))} />
      </>
    );
  },
});
