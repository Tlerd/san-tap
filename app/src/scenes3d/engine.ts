import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { Colors } from '../theme';
import { buildPolyline, chainSegments, parseFlowName, partIdFromName, samplePolyline, type Polyline, type Vec3 } from './logic/flow';

/** Màu vật liệu trong cảnh. Các tên trùng theme lấy thẳng từ theme. */
export type Paint =
  | 'ink' | 'inkSoft' | 'court' | 'courtSoft' | 'mark' | 'markSoft' | 'red' | 'redSoft'
  | 'white' | 'base' | 'base2' | 'base3' | 'chip' | 'board' | 'leaf' | 'sheet' | 'grid' | 'violet' | 'mint';

export function palette(c: Colors, dark: boolean): Record<Paint, string> {
  const own = dark
    ? { white: '#D9DDF0', base: '#4A5078', base2: '#3A3F63', base3: '#767DA6', chip: '#0F1024', board: '#1E6A56', leaf: '#3E9C7D', violet: '#7C6AD6', mint: '#2F8F74' }
    : { white: '#FFFFFF', base: '#DCE5F1', base2: '#BFCDE0', base3: '#8496B2', chip: '#262244', board: '#178A69', leaf: '#4FB08F', violet: '#9583E0', mint: '#67C2A2' };
  return { ink: c.ink, inkSoft: c.inkSoft, court: c.court, courtSoft: c.courtSoft, mark: c.mark, markSoft: c.markSoft, red: c.red, redSoft: c.redSoft, sheet: c.sheet, grid: c.line, ...own };
}

export type LabelTone = 'plain' | 'mark' | 'court' | 'red' | 'ink' | 'muted';
type Label = { id: string; el: HTMLDivElement; at: THREE.Object3D | THREE.Vector3; dy: number; prio: number; w: number; h: number; on: boolean; part?: string; owner?: THREE.Object3D; text: string; tone: LabelTone; alarm: LabelTone | null };
type Tween = { obj: THREE.Object3D | null; key: string; t: number; dur: number; step: (k: number) => void; done?: () => void };
export type Pose = { x?: number; y?: number; z?: number; s?: number; ry?: number };
export type BoxOpt = { r?: number; x?: number; y?: number; z?: number; parent?: THREE.Object3D; alpha?: number; shadow?: boolean };
export type View = { az: number; el: number };
export type FlowOpt = { color?: Paint | string; speed?: number; pulses?: number; width?: number; on?: boolean };
export type FlowHandle = {
  setOn(on: boolean): void;
  setSpeed(speed: number): void;
  setColor(color: Paint | string): void;
  readonly on: boolean;
};

type FlowItem = {
  line: Polyline;
  group: THREE.Group;
  pulses: THREE.InstancedMesh;
  pulseMat: THREE.MeshBasicMaterial;
  ribbonMat: THREE.MeshBasicMaterial;
  count: number;
  width: number;
  speed: number;
  phase: number;
  on: boolean;
};

const rawName = (o: THREE.Object3D): string =>
  typeof o.userData?.name === 'string' && o.userData.name ? o.userData.name : o.name;

// Bộ nhớ đệm glTF theo id mô hình, tránh tải lại khi mở lại bài học.
const modelCache = new Map<string, Promise<THREE.Group>>();
const modelReady = new Map<string, THREE.Group>();
let sharedLoader: GLTFLoader | null = null;

function getLoader(): GLTFLoader {
  if (!sharedLoader) {
    sharedLoader = new GLTFLoader();
    sharedLoader.setMeshoptDecoder(MeshoptDecoder);
  }
  return sharedLoader;
}

export function peekModel(id: string): THREE.Group | null {
  return modelReady.get(id) ?? null;
}

export function loadModel(id: string): Promise<THREE.Group> {
  const hit = modelCache.get(id);
  if (hit) return hit;
  const p = Promise.resolve(MeshoptDecoder.ready)
    .then(
      () =>
        new Promise<THREE.Group>((resolve, reject) => {
          getLoader().load(
            `/models/${encodeURIComponent(id)}.glb`,
            (gltf) => resolve(gltf.scene),
            undefined,
            (err) => reject(err instanceof Error ? err : new Error(String(err))),
          );
        }),
    )
    .then((scene) => {
      modelReady.set(id, scene);
      return scene;
    })
    .catch((err) => {
      modelCache.delete(id);
      throw err;
    });
  modelCache.set(id, p);
  return p;
}

const ease = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const Z_AXIS = V(0, 0, 1);

/** Dựng renderer, camera, điều khiển, nhãn. Chỉ vẽ khi có gì đó thay đổi. */
export class Engine {
  readonly scene = new THREE.Scene();
  readonly root = new THREE.Group();
  readonly gltf: THREE.Group | null = null;
  readonly camera = new THREE.PerspectiveCamera(26, 1, 0.1, 400);
  readonly renderer: THREE.WebGLRenderer;
  readonly controls: OrbitControls;
  readonly paint: Record<Paint, string>;
  width = 1;
  height = 1;
  /** Phần trên của khung hình chừa cho nhãn. */
  pad = 0.9;
  onPick?: (part: string | null) => void;
  onHover?: (part: string | null) => void;
  /** Trả về true thì vẽ tiếp khung sau. */
  onFrame?: (t: number, dt: number) => boolean;

  private canvas: HTMLCanvasElement;
  private overlay: HTMLDivElement;
  private labels = new Map<string, Label>();
  private tweens: Tween[] = [];
  private flowItems: FlowItem[] = [];
  private namedNodes = new Map<string, THREE.Object3D>();
  private geos = new Map<string, THREE.BufferGeometry>();
  private mats = new Map<string, THREE.Material>();
  private extra: { dispose(): void }[] = [];
  private flowMat4 = new THREE.Matrix4();
  private flowQuat = new THREE.Quaternion();
  private flowPos = new THREE.Vector3();
  private flowDir = new THREE.Vector3();
  private flowScale = new THREE.Vector3();
  private raf = 0;
  private last = 0;
  private visible = true;
  private onScreen = true;
  private dead = false;
  private engaged = false;
  private down: { x: number; y: number; id: number } | null = null;
  private hovered: string | null = null;
  private ray = new THREE.Raycaster();
  private marker = new THREE.Group();
  private trace: THREE.InstancedMesh | null = null;
  private cleanups: (() => void)[] = [];
  private frameArgs: { box: THREE.Box3; view: View } | null = null;
  private sun: THREE.DirectionalLight;
  private userMoved = false;

  constructor(
    readonly host: HTMLElement,
    readonly c: Colors,
    readonly dark: boolean,
    readonly motion: boolean,
    onLost: () => void,
    gltf?: THREE.Group | null,
  ) {
    this.paint = palette(c, dark);
    this.canvas = document.createElement('canvas');
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.canvas.style.cssText = 'display:block;width:100%;height:100%;outline:none';
    this.canvas.setAttribute('aria-hidden', 'true');
    this.overlay = document.createElement('div');
    this.overlay.style.cssText = 'position:absolute;inset:0;overflow:hidden;pointer-events:none';
    host.append(this.canvas, this.overlay);

    // Tổng sáng ở mặt trên xấp xỉ pi, nên mặt trên giữ đúng màu của theme.
    const hemi = new THREE.HemisphereLight('#ffffff', dark ? '#8f8fc4' : '#c3cbe6', dark ? 2.1 : 2.25);
    this.sun = new THREE.DirectionalLight('#ffffff', 1.25);
    this.sun.position.set(-7, 14, 9);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1024, 1024);
    this.sun.shadow.radius = 5;
    this.sun.shadow.normalBias = 0.03;
    this.sun.shadow.intensity = dark ? 0.55 : 0.32;
    this.scene.add(hemi, this.sun, this.sun.target, this.root, this.marker);
    if (gltf) {
      this.gltf = gltf;
      this.setupGltf(gltf);
    }

    this.controls = new OrbitControls(this.camera, this.canvas);
    this.controls.enablePan = false;
    this.controls.enableDamping = motion;
    this.controls.dampingFactor = 0.12;
    this.controls.minPolarAngle = 0.25;
    this.controls.maxPolarAngle = Math.PI / 2 - 0.06;
    this.controls.rotateSpeed = 0.7;
    this.controls.addEventListener('change', this.invalidate);
    this.controls.addEventListener('start', () => {
      this.kill(this.camera);
      this.userMoved = true;
    });
    // Một ngón vuốt dọc thì cuộn trang, vuốt ngang thì xoay cảnh.
    this.canvas.style.touchAction = 'pan-y';

    this.listen(host, 'wheel', (e) => {
      if ((e as WheelEvent).ctrlKey || this.engaged) return;
      e.stopPropagation();
    }, { capture: true });
    this.listen(host, 'pointerleave', (e) => {
      if ((e as PointerEvent).pointerType === 'mouse') this.engaged = false;
      this.hover(null);
    });
    this.listen(this.canvas, 'pointerdown', (e) => {
      const p = e as PointerEvent;
      this.down = this.down ? null : { x: p.clientX, y: p.clientY, id: p.pointerId };
    });
    this.listen(this.canvas, 'pointercancel', () => (this.down = null));
    this.listen(document, 'pointerup', (e) => {
      const p = e as PointerEvent;
      const d = this.down;
      this.down = null;
      if (!d || d.id !== p.pointerId || Math.hypot(p.clientX - d.x, p.clientY - d.y) > 6) return;
      if (p.pointerType === 'mouse') this.engaged = true;
      this.onPick?.(this.partAt(p));
    });
    this.listen(this.canvas, 'pointermove', (e) => {
      const p = e as PointerEvent;
      if (p.pointerType === 'mouse' && p.buttons === 0) this.hover(this.partAt(p));
    });
    this.listen(document, 'visibilitychange', () => this.setVisible());
    this.listen(this.canvas, 'webglcontextlost', (e) => {
      e.preventDefault();
      if (!this.dead) onLost();
    });

    const ro = new ResizeObserver(() => this.resize());
    ro.observe(host);
    const io = new IntersectionObserver((es) => {
      this.onScreen = es[es.length - 1].isIntersecting;
      this.setVisible();
    });
    io.observe(host);
    this.cleanups.push(() => ro.disconnect(), () => io.disconnect());
    // Font tải xong thì đo lại nhãn.
    document.fonts?.ready.then(() => {
      if (this.dead) return;
      for (const l of this.labels.values()) this.measure(l);
      this.invalidate();
    });
    this.resize();
  }

  private listen(t: EventTarget, type: string, fn: (e: Event) => void, opt?: AddEventListenerOptions) {
    t.addEventListener(type, fn, opt);
    this.cleanups.push(() => t.removeEventListener(type, fn, opt));
  }
  private setVisible() {
    const v = this.onScreen && !document.hidden;
    if (v === this.visible) return;
    this.visible = v;
    if (v) this.invalidate();
    else {
      cancelAnimationFrame(this.raf);
      this.raf = 0;
      this.last = 0;
    }
  }

  private setupGltf(gltf: THREE.Group) {
    // Môi trường phản xạ nhẹ để kim loại (đồng, vàng, nhôm) trong glTF có độ bóng tự nhiên.
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const env = new RoomEnvironment();
    const envRT = pmrem.fromScene(env, 0.04);
    this.scene.environment = envRT.texture;
    this.scene.environmentIntensity = this.dark ? 0.5 : 0.72;
    env.dispose();
    pmrem.dispose();
    this.keep(envRT);

    gltf.traverse((o) => {
      const name = rawName(o);
      if (name && !this.namedNodes.has(name)) this.namedNodes.set(name, o);
      const pid = partIdFromName(name);
      if (pid) o.userData.part = pid;
      if (name.startsWith('flow:')) {
        o.visible = false;
        o.userData.ghost = true;
        o.userData.pass = true;
        o.traverse((ch) => {
          ch.visible = false;
          ch.userData.ghost = true;
          ch.userData.pass = true;
        });
      }
      if ((o as THREE.Mesh).isMesh) {
        const isTrace = name.startsWith('trace:') || (!!o.parent && rawName(o.parent).startsWith('trace:'));
        o.receiveShadow = true;
        o.castShadow = !isTrace;
      }
    });
    this.root.add(gltf);
    this.root.updateMatrixWorld(true);
  }

  /** Tìm object trong glTF (hoặc toàn cảnh) theo tên gốc (part:cpu, node:lid…). */
  node(name: string): THREE.Object3D | null {
    const hit = this.namedNodes.get(name);
    if (hit) return hit;
    let found: THREE.Object3D | null = null;
    this.root.traverse((o) => {
      if (!found && (rawName(o) === name || o.name === name)) found = o;
    });
    return found;
  }

  /** Đọc các đường tín hiệu `flow:<channel>:<n>` từ glTF thành mảng điểm theo toạ độ của `root`. */
  flows(channel: string): THREE.Vector3[][] {
    const entries: { index: number; obj: THREE.Object3D }[] = [];
    const scope = this.gltf ?? this.root;
    scope.traverse((o) => {
      const parsed = parseFlowName(rawName(o));
      if (parsed && parsed.channel === channel) entries.push({ index: parsed.index, obj: o });
    });
    entries.sort((a, b) => a.index - b.index);
    if (!entries.length) return [];

    this.root.updateMatrixWorld(true);
    const rootInv = this.root.matrixWorld.clone().invert();
    const toRoot = new THREE.Matrix4();
    const tmp = new THREE.Vector3();
    const out: THREE.Vector3[][] = [];

    for (const { obj } of entries) {
      let lineObj: THREE.Object3D | null = null;
      obj.traverse((ch) => {
        if (!lineObj && ((ch as THREE.LineSegments).isLineSegments || (ch as THREE.Line).isLine)) lineObj = ch;
      });
      if (!lineObj) continue;
      const geo = (lineObj as THREE.Line).geometry;
      const pos = geo.getAttribute('position');
      if (!pos || pos.count < 2) continue;

      toRoot.multiplyMatrices(rootInv, (lineObj as THREE.Object3D).matrixWorld);
      const readPt = (i: number): Vec3 => {
        tmp.fromBufferAttribute(pos, i).applyMatrix4(toRoot);
        return { x: tmp.x, y: tmp.y, z: tmp.z };
      };

      let pts: Vec3[];
      if ((lineObj as THREE.LineSegments).isLineSegments) {
        const idx = geo.getIndex();
        const segs: [Vec3, Vec3][] = [];
        if (idx) {
          for (let i = 0; i + 1 < idx.count; i += 2) segs.push([readPt(idx.getX(i)), readPt(idx.getX(i + 1))]);
        } else {
          for (let i = 0; i + 1 < pos.count; i += 2) segs.push([readPt(i), readPt(i + 1)]);
        }
        pts = chainSegments(segs);
      } else {
        pts = [];
        for (let i = 0; i < pos.count; i++) pts.push(readPt(i));
      }

      if (pts.length >= 2) out.push(pts.map((p) => V(p.x, p.y, p.z)));
    }
    return out;
  }

  private resolveColor(color?: Paint | string): string {
    if (!color) return this.paint.mark;
    return color in this.paint ? this.paint[color as Paint] : color;
  }

  /** Vẽ dòng tín hiệu: vệt sáng nền + các xung phát sáng chạy dọc đường gấp khúc (1 draw call mỗi đường). */
  flow(points: THREE.Vector3[], opt: FlowOpt = {}): FlowHandle {
    const line = buildPolyline(points);
    const width = opt.width ?? 0.046;
    const speed = opt.speed ?? 1.6;
    const on = opt.on ?? true;
    const count = Math.max(1, opt.pulses ?? Math.max(2, Math.round(line.total / 0.95)));
    const hex = this.resolveColor(opt.color);

    const group = new THREE.Group();
    group.userData.ghost = true;
    group.userData.pass = true;
    group.visible = on;

    // Vệt sáng nền dạng dải phẳng để độ dày đồng đều trên mọi GPU/trình duyệt.
    const ribbonGeo = this.keep(this.buildRibbonGeo(line.points, width * (this.motion ? 0.8 : 1.05)));
    const ribbonMat = this.keep(
      new THREE.MeshBasicMaterial({
        color: hex,
        transparent: true,
        opacity: this.motion ? 0.46 : 0.88,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    const ribbon = new THREE.Mesh(ribbonGeo, ribbonMat);
    ribbon.userData.ghost = true;
    ribbon.userData.pass = true;
    group.add(ribbon);

    // Các viên xung phát sáng: một InstancedMesh dùng chung hình con nhộng.
    const pulseGeo = this.geo('flow-capsule', () => {
      const g = new THREE.CapsuleGeometry(0.5, 2.2, 4, 8);
      g.rotateX(Math.PI / 2);
      return g;
    });
    const pulseColor = new THREE.Color(hex).lerp(new THREE.Color('#ffffff'), 0.34);
    const pulseMat = this.keep(
      new THREE.MeshBasicMaterial({
        color: pulseColor,
        transparent: true,
        opacity: this.motion ? 0.96 : 0.9,
        depthWrite: false,
      }),
    );
    const pulses = new THREE.InstancedMesh(pulseGeo, pulseMat, count);
    pulses.castShadow = false;
    pulses.receiveShadow = false;
    pulses.frustumCulled = false;
    pulses.userData.ghost = true;
    pulses.userData.pass = true;
    group.add(pulses);

    this.root.add(group);
    const item: FlowItem = {
      line,
      group,
      pulses,
      pulseMat,
      ribbonMat,
      count,
      width,
      speed,
      phase: (this.flowItems.length * 0.17) % 1,
      on,
    };
    this.flowItems.push(item);
    this.updateFlowInstances(item);
    this.invalidate();

    return {
      get on() {
        return item.on;
      },
      setOn: (next) => {
        if (item.on === next) return;
        item.on = next;
        item.group.visible = next;
        this.invalidate();
      },
      setSpeed: (next) => {
        const s = Math.max(0, next);
        if (item.speed === s) return;
        item.speed = s;
        this.invalidate();
      },
      setColor: (next) => {
        const h = this.resolveColor(next);
        item.ribbonMat.color.set(h);
        item.pulseMat.color.set(h).lerp(new THREE.Color('#ffffff'), 0.28);
        this.invalidate();
      },
    };
  }

  private buildRibbonGeo(pts: Vec3[], width: number): THREE.BufferGeometry {
    const geo = new THREE.BufferGeometry();
    if (pts.length < 2) return geo;
    const half = width * 0.5;
    const segNorms: [number, number][] = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const dx = pts[i + 1].x - pts[i].x;
      const dz = pts[i + 1].z - pts[i].z;
      const len = Math.hypot(dx, dz);
      segNorms.push(len < 1e-6 ? [0, 1] : [-dz / len, dx / len]);
    }
    const verts: number[] = [];
    const indices: number[] = [];
    for (let i = 0; i < pts.length; i++) {
      let ox: number;
      let oz: number;
      if (i === 0) {
        [ox, oz] = [segNorms[0][0] * half, segNorms[0][1] * half];
      } else if (i === pts.length - 1) {
        const last = segNorms[segNorms.length - 1];
        [ox, oz] = [last[0] * half, last[1] * half];
      } else {
        const [n1x, n1z] = segNorms[i - 1];
        const [n2x, n2z] = segNorms[i];
        let bx = n1x + n2x;
        let bz = n1z + n2z;
        const bl = Math.hypot(bx, bz);
        if (bl < 1e-5) {
          [ox, oz] = [n1x * half, n1z * half];
        } else {
          bx /= bl;
          bz /= bl;
          const dot = Math.max(0.42, bx * n1x + bz * n1z);
          [ox, oz] = [(bx * half) / dot, (bz * half) / dot];
        }
      }
      const p = pts[i];
      verts.push(p.x + ox, p.y - 0.004, p.z + oz);
      verts.push(p.x - ox, p.y - 0.004, p.z - oz);
      if (i > 0) {
        const b = (i - 1) * 2;
        indices.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
      }
    }
    geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    geo.setIndex(indices);
    return geo;
  }

  private updateFlowInstances(item: FlowItem) {
    const { line, pulses, count, width, phase } = item;
    const rad = width * 1.15;
    const lenScale = width * 1.55;
    for (let i = 0; i < count; i++) {
      const u = ((i / count) + (this.motion ? phase : 0.5 / count)) % 1;
      const s = samplePolyline(line, u);
      // Mềm ở hai đầu dây để xung không bật/tắt gắt.
      const edge = Math.min(1, Math.min(u, 1 - u) / 0.08);
      const k = 0.2 + 0.8 * edge;
      this.flowPos.set(s.pos.x, s.pos.y + 0.008, s.pos.z);
      this.flowDir.set(s.dir.x, s.dir.y, s.dir.z);
      if (this.flowDir.lengthSq() > 1e-8) {
        this.flowDir.normalize();
        this.flowQuat.setFromUnitVectors(Z_AXIS, this.flowDir);
      } else {
        this.flowQuat.identity();
      }
      this.flowScale.set(rad * k, rad * k, lenScale * k);
      this.flowMat4.compose(this.flowPos, this.flowQuat, this.flowScale);
      pulses.setMatrixAt(i, this.flowMat4);
    }
    pulses.instanceMatrix.needsUpdate = true;
  }

  get narrow() {
    return this.width < 520;
  }

  // ---------- vẽ ----------
  invalidate = () => {
    if (this.raf || this.dead || !this.visible) return;
    this.raf = requestAnimationFrame(this.frame);
  };
  private frame = (now: number) => {
    this.raf = 0;
    // Tab vừa quay lại thì không nhảy cóc.
    const dt = Math.min(64, this.last ? now - this.last : 16);
    this.last = now;
    let busy = this.tweens.length > 0;
    for (const w of [...this.tweens]) {
      w.t += dt;
      if (w.t <= 0) continue;
      const k = Math.min(1, w.t / w.dur);
      w.step(k);
      if (k >= 1) {
        const i = this.tweens.indexOf(w);
        if (i >= 0) this.tweens.splice(i, 1);
        w.done?.();
      }
    }
    if (this.motion && this.flowItems.length) {
      const dtSec = dt / 1000;
      for (const f of this.flowItems) {
        if (!f.on || f.speed <= 0 || f.line.total <= 1e-4) continue;
        f.phase = (f.phase + (f.speed * dtSec) / f.line.total) % 1;
        this.updateFlowInstances(f);
        busy = true;
      }
    }
    if (this.onFrame?.(now, dt)) busy = true;
    // 'change' của controls sẽ tự gọi invalidate khi còn quán tính.
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
    this.placeLabels();
    if (busy || this.tweens.length) this.invalidate();
    else if (!this.raf) this.last = 0;
  };

  resize() {
    const w = this.host.clientWidth;
    const h = this.host.clientHeight;
    if (!w || !h || this.dead) return;
    if (w === this.width && h === this.height) return;
    this.width = w;
    this.height = h;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    if (this.frameArgs && !this.userMoved) this.look(this.frameArgs.box, this.frameArgs.view, 0);
    this.invalidate();
  }

  // ---------- chuyển động ----------
  kill(obj: THREE.Object3D, key?: string) {
    this.tweens = this.tweens.filter((w) => !(w.obj === obj && (!key || w.key === key)));
  }
  animate(obj: THREE.Object3D | null, key: string, dur: number, step: (k: number) => void, done?: () => void, delay = 0) {
    if (obj) this.kill(obj, key);
    if (!this.motion || dur <= 0) {
      step(1);
      done?.();
      this.invalidate();
      return;
    }
    this.tweens.push({ obj, key, t: -delay, dur, step: (k) => step(ease(k)), done });
    this.invalidate();
  }
  to(obj: THREE.Object3D, p: Pose, dur = 450, done?: () => void, delay = 0) {
    const a = { x: obj.position.x, y: obj.position.y, z: obj.position.z, s: obj.scale.x, ry: obj.rotation.y };
    const b = { ...a, ...p };
    if (a.x === b.x && a.y === b.y && a.z === b.z && a.s === b.s && a.ry === b.ry) {
      this.kill(obj, 'pose');
      done?.();
      return;
    }
    const mix = (i: number, j: number, k: number) => i + (j - i) * k;
    this.animate(obj, 'pose', dur, (k) => {
      obj.position.set(mix(a.x, b.x, k), mix(a.y, b.y, k), mix(a.z, b.z, k));
      obj.scale.setScalar(Math.max(0.0001, mix(a.s, b.s, k)));
      obj.rotation.y = mix(a.ry, b.ry, k);
    }, done, delay);
  }

  /** Cung nối hai điểm, nhấc lên theo khoảng cách. */
  arc(a: THREE.Vector3, b: THREE.Vector3, lift = 0.22): THREE.Curve<THREE.Vector3> {
    const m = a.clone().add(b).multiplyScalar(0.5);
    m.y = Math.max(a.y, b.y) + a.distanceTo(b) * lift;
    return new THREE.QuadraticBezierCurve3(a.clone(), m, b.clone());
  }
  /** Cho một vật bay qua các điểm rồi biến mất. */
  fly(points: THREE.Vector3[], opt: { ms?: number; paint?: Paint; size?: number; done?: () => void; key?: string; delay?: number; lift?: number; keep?: boolean; ball?: boolean } = {}) {
    if (points.length < 2) return;
    const key = opt.key ?? 'fly';
    const size = opt.size ?? 0.34;
    const curves = points.slice(1).map((p, i) => this.arc(points[i], p, opt.lift));
    const lens = curves.map((c) => Math.max(0.01, c.getLength()));
    const total = lens.reduce((a, b) => a + b, 0);
    const m = new THREE.Mesh(opt.ball ? this.geo('ball', () => new THREE.IcosahedronGeometry(0.5, 3)) : this.boxGeo(1, 0.72, 1, 0.16), this.mat(opt.paint ?? 'mark'));
    m.scale.setScalar(size);
    m.castShadow = true;
    m.visible = false;
    m.userData.fly = key;
    this.root.add(m);
    const end = () => {
      if (!opt.keep) this.root.remove(m);
      opt.done?.();
    };
    if (!this.motion) {
      // Không chuyển động: để vật ở đích, người học vẫn thấy nó đã tới đâu.
      for (const o of this.root.children.filter((o) => o.userData.fly === key && o !== m)) this.root.remove(o);
      m.position.copy(points[points.length - 1]);
      m.visible = true;
      opt.done?.();
      this.invalidate();
      return;
    }
    this.animate(m, 'fly', opt.ms ?? 1200, (k) => {
      m.visible = true;
      let d = k * total;
      let i = 0;
      while (i < lens.length - 1 && d > lens[i]) d -= lens[i++];
      m.position.copy(curves[i].getPoint(Math.min(1, d / lens[i])));
    }, end, opt.delay);
  }
  clearFly(key = 'fly') {
    for (const o of this.root.children.filter((o) => o.userData.fly === key)) {
      this.kill(o);
      this.root.remove(o);
    }
    this.invalidate();
  }
  /** Vệt chấm vàng cho đường đi, để khi đứng yên vẫn đọc được. */
  setTrace(points: THREE.Vector3[] | null, dot = 0.07) {
    if (this.trace) {
      this.root.remove(this.trace);
      this.trace.dispose();
      this.trace = null;
    }
    if (points && points.length > 1) {
      const spots: THREE.Vector3[] = [];
      for (let i = 1; i < points.length; i++) {
        const c = this.arc(points[i - 1], points[i]);
        const n = Math.min(60, Math.max(3, Math.round(c.getLength() / (dot * 5))));
        for (let k = 1; k < n; k++) spots.push(c.getPoint(k / n));
      }
      const im = new THREE.InstancedMesh(this.geo('dot', () => new THREE.IcosahedronGeometry(0.5, 1)), this.mat('mark'), spots.length);
      const m = new THREE.Matrix4();
      spots.forEach((p, i) => im.setMatrixAt(i, m.makeScale(dot, dot, dot).setPosition(p)));
      im.userData.ghost = true;
      this.trace = im;
      this.root.add(im);
    }
    this.invalidate();
  }

  // ---------- hình khối ----------
  geo(key: string, make: () => THREE.BufferGeometry): THREE.BufferGeometry {
    let g = this.geos.get(key);
    if (!g) this.geos.set(key, (g = make()));
    return g;
  }
  boxGeo(w: number, h: number, d: number, r = 0.06) {
    const rr = Math.min(r, w / 2.01, h / 2.01, d / 2.01);
    return this.geo(`b${w.toFixed(3)},${h.toFixed(3)},${d.toFixed(3)},${rr.toFixed(3)}`, () => new RoundedBoxGeometry(w, h, d, 2, rr));
  }
  mat(p: Paint, alpha = 1): THREE.Material {
    const key = `${p}@${alpha}`;
    let m = this.mats.get(key);
    if (!m) {
      m = new THREE.MeshLambertMaterial({ color: this.paint[p], transparent: alpha < 1, opacity: alpha, depthWrite: alpha >= 1 });
      this.mats.set(key, m);
    }
    return m;
  }
  keep<T extends { dispose(): void }>(x: T): T {
    this.extra.push(x);
    return x;
  }
  group(o: { x?: number; y?: number; z?: number; parent?: THREE.Object3D; part?: string } = {}) {
    const g = new THREE.Group();
    g.position.set(o.x ?? 0, o.y ?? 0, o.z ?? 0);
    if (o.part) g.userData.part = o.part;
    (o.parent ?? this.root).add(g);
    return g;
  }
  private put(g: THREE.BufferGeometry, p: Paint, o: BoxOpt) {
    const m = new THREE.Mesh(g, this.mat(p, o.alpha));
    m.position.set(o.x ?? 0, o.y ?? 0, o.z ?? 0);
    m.castShadow = o.shadow ?? !o.alpha;
    m.receiveShadow = !o.alpha;
    (o.parent ?? this.root).add(m);
    return m;
  }
  /** y là đáy của khối, để xếp chồng cho dễ. */
  box(w: number, h: number, d: number, p: Paint, o: BoxOpt = {}) {
    return this.put(this.boxGeo(w, h, d, o.r), p, { ...o, y: (o.y ?? 0) + h / 2 });
  }
  cyl(r: number, h: number, p: Paint, o: BoxOpt & { top?: number; seg?: number } = {}) {
    const seg = o.seg ?? 32;
    const top = o.top ?? r;
    const e = Math.min(0.07, h / 4, r / 4);
    const g = this.geo(`c${r},${h},${top},${seg}`, () => {
      if (top !== r) return new THREE.CylinderGeometry(top, r, h, seg);
      const pts = [V(0, -h / 2), V(r - e, -h / 2), V(r, -h / 2 + e), V(r, h / 2 - e), V(r - e, h / 2), V(0, h / 2)].map((v) => new THREE.Vector2(v.x, v.y));
      return new THREE.LatheGeometry(pts, seg).toNonIndexed();
    });
    if (top === r && !g.userData.flat) {
      g.computeVertexNormals();
      g.userData.flat = true;
    }
    return this.put(g, p, { ...o, y: (o.y ?? 0) + h / 2 });
  }
  ball(r: number, p: Paint, o: BoxOpt = {}) {
    const m = this.put(this.geo('ball', () => new THREE.IcosahedronGeometry(0.5, 3)), p, o);
    m.scale.setScalar(r * 2);
    return m;
  }
  /** Database: hình trụ ba lớp. */
  db(r: number, h: number, p: Paint, o: BoxOpt = {}) {
    const g = this.group({ x: o.x, y: o.y, z: o.z, parent: o.parent });
    const gap = h * 0.06;
    const each = (h - gap * 2) / 3;
    for (let i = 0; i < 3; i++) this.cyl(r, each, p, { y: i * (each + gap), parent: g });
    this.cyl(r * 0.9, h - 0.1, 'base3', { y: 0.05, parent: g });
    return g;
  }
  /** Thanh nối hai điểm trên mặt phẳng, dùng cho dây và vạch. */
  bar(a: THREE.Vector3, b: THREE.Vector3, w: number, p: Paint, parent?: THREE.Object3D, h = 0.05) {
    const len = a.distanceTo(b);
    const m = this.put(this.boxGeo(1, 1, 1, 0.001), p, { parent });
    m.scale.set(len, h, w);
    m.position.copy(a).add(b).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(V(1, 0, 0), b.clone().sub(a).normalize());
    m.castShadow = false;
    return m;
  }
  arrow(a: THREE.Vector3, b: THREE.Vector3, p: Paint, w = 0.12, parent?: THREE.Object3D) {
    const g = this.group({ parent });
    const dir = b.clone().sub(a);
    const len = dir.length();
    dir.normalize();
    const head = Math.min(len * 0.45, w * 3.4);
    this.bar(a, b.clone().addScaledVector(dir, -head), w, p, g, w);
    const cone = this.put(this.geo('cone', () => new THREE.ConeGeometry(0.5, 1, 16)), p, { parent: g });
    cone.scale.set(w * 3, head, w * 3);
    cone.position.copy(b).addScaledVector(dir, -head / 2);
    cone.quaternion.setFromUnitVectors(V(0, 1, 0), dir);
    return g;
  }
  /** Tờ giấy kẻ ô: mặt đất của mọi cảnh. */
  sheet(w: number, d: number, o: { x?: number; z?: number; y?: number } = {}) {
    const g = this.group({ x: o.x, y: o.y ?? 0, z: o.z });
    const slab = this.box(w, 0.16, d, 'sheet', { y: -0.16, r: 0.05, parent: g });
    slab.castShadow = false;
    const pts: number[] = [];
    const stepBy = 0.5;
    for (let x = -w / 2 + stepBy; x < w / 2 - 0.01; x += stepBy) pts.push(x, 0.004, -d / 2 + 0.06, x, 0.004, d / 2 - 0.06);
    for (let z = -d / 2 + stepBy; z < d / 2 - 0.01; z += stepBy) pts.push(-w / 2 + 0.06, 0.004, z, w / 2 - 0.06, 0.004, z);
    const geo = this.keep(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    const lines = new THREE.LineSegments(geo, this.keep(new THREE.LineBasicMaterial({ color: this.paint.grid, transparent: true, opacity: this.dark ? 0.45 : 0.6 })));
    g.add(lines);
    g.userData.ghost = true;
    return g;
  }
  /** Chữ in lên mặt khối, vẽ bằng canvas với font Lexend. */
  decal(text: string, h: number, p: Paint | string, o: { x?: number; y?: number; z?: number; parent?: THREE.Object3D; flat?: boolean; ry?: number } = {}) {
    const cv = document.createElement('canvas');
    const px = 96;
    const css = `600 ${px * 0.72}px Lexend_600SemiBold, Lexend, sans-serif`;
    const g2 = cv.getContext('2d')!;
    const tex = this.keep(new THREE.CanvasTexture(cv));
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    const mat = this.keep(new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
    const m = new THREE.Mesh(this.geo('plane', () => new THREE.PlaneGeometry(1, 1)), mat);
    const draw = () => {
      g2.font = css;
      cv.width = Math.ceil(g2.measureText(text).width) + 16;
      cv.height = px;
      g2.font = css;
      g2.fillStyle = p in this.paint ? this.paint[p as Paint] : p;
      g2.textBaseline = 'middle';
      g2.textAlign = 'center';
      g2.fillText(text, cv.width / 2, px / 2 + 3);
      // Kích thước canvas đổi thì texture trên GPU phải tạo lại.
      tex.dispose();
      tex.needsUpdate = true;
      m.scale.set((h * cv.width) / px, h, 1);
    };
    draw();
    document.fonts?.load(css).then(() => {
      if (this.dead) return;
      draw();
      this.invalidate();
    }, () => {});
    m.position.set(o.x ?? 0, o.y ?? 0, o.z ?? 0);
    if (o.flat) m.rotation.x = -Math.PI / 2;
    if (o.ry) m.rotation.y = o.ry;
    m.userData.ghost = true;
    (o.parent ?? this.root).add(m);
    return m;
  }

  // ---------- hộp bao, camera ----------
  /** Hộp bao theo toạ độ thế giới, bỏ qua đồ phụ (ghost) và vật đang bay. */
  boxOf(...objs: THREE.Object3D[]): THREE.Box3 {
    const out = new THREE.Box3();
    const tmp = new THREE.Box3();
    const visit = (o: THREE.Object3D) => {
      if (o.userData.ghost || o.userData.fly || !o.visible) return;
      const m = o as THREE.Mesh;
      if (m.isMesh) {
        if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
        const im = o as THREE.InstancedMesh;
        if (im.isInstancedMesh) {
          im.computeBoundingBox();
          tmp.copy(im.boundingBox!);
        } else tmp.copy(m.geometry.boundingBox!);
        out.union(tmp.applyMatrix4(o.matrixWorld));
      }
      o.children.forEach(visit);
    };
    for (const o of objs) {
      o.updateWorldMatrix(true, true);
      visit(o);
    }
    return out;
  }
  /** Đưa camera tới chỗ thấy trọn hộp, tính đúng cho cả khung ngang và khung dọc. */
  look(box: THREE.Box3, view: View, dur = 900) {
    this.frameArgs = { box: box.clone(), view };
    this.userMoved = false;
    const az = (view.az * Math.PI) / 180;
    const el = (view.el * Math.PI) / 180;
    const back = V(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
    const right = V(Math.cos(az), 0, -Math.sin(az));
    const up = back.clone().cross(right);
    const tv = Math.tan((this.camera.fov * Math.PI) / 360) * this.pad;
    const th = Math.tan((this.camera.fov * Math.PI) / 360) * this.camera.aspect * this.pad;
    const target = box.getCenter(V());
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i < 8; i++) pts.push(V(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z));
    let dist = 1;
    // Vài vòng lặp để tâm hình nằm giữa khung, không chỉ tâm hộp.
    for (let it = 0; it < 6; it++) {
      dist = 0.5;
      for (const p of pts) {
        const q = p.clone().sub(target);
        const z = q.dot(back);
        dist = Math.max(dist, Math.abs(q.dot(right)) / th + z, Math.abs(q.dot(up)) / tv + z);
      }
      let [x0, x1, y0, y1] = [9e9, -9e9, 9e9, -9e9];
      for (const p of pts) {
        const q = p.clone().sub(target);
        const dz = dist - q.dot(back);
        const [x, y] = [q.dot(right) / dz, q.dot(up) / dz];
        [x0, x1, y0, y1] = [Math.min(x0, x), Math.max(x1, x), Math.min(y0, y), Math.max(y1, y)];
      }
      target.addScaledVector(right, ((x0 + x1) / 2) * dist).addScaledVector(up, ((y0 + y1) / 2) * dist);
    }
    const pos = target.clone().addScaledVector(back, dist);
    this.controls.minDistance = dist * 0.3;
    this.controls.maxDistance = dist * 2.5;
    const p0 = this.camera.position.clone();
    const t0 = this.controls.target.clone();
    this.animate(this.camera, 'look', dur, (k) => {
      this.camera.position.lerpVectors(p0, pos, k);
      this.controls.target.lerpVectors(t0, target, k);
      this.camera.lookAt(this.controls.target);
    });
  }
  zoom(f: number) {
    const o = this.camera.position.clone().sub(this.controls.target);
    const len = THREE.MathUtils.clamp(o.length() * f, this.controls.minDistance, this.controls.maxDistance);
    const p0 = this.camera.position.clone();
    const p1 = this.controls.target.clone().add(o.setLength(len));
    this.userMoved = true;
    this.animate(this.camera, 'look', 250, (k) => this.camera.position.lerpVectors(p0, p1, k));
  }
  /** Bóng đổ phủ vừa cảnh. */
  fitLight(box: THREE.Box3) {
    const c = box.getCenter(V());
    const r = box.getSize(V()).length() / 2 + 0.5;
    this.sun.target.position.copy(c);
    this.sun.position.copy(c).add(V(-0.45, 1, 0.55).normalize().multiplyScalar(r * 2));
    const cam = this.sun.shadow.camera;
    [cam.left, cam.right, cam.top, cam.bottom, cam.near, cam.far] = [-r, r, r, -r, 0.1, r * 4];
    cam.updateProjectionMatrix();
    this.invalidate();
  }

  // ---------- vạch vàng: chỗ đang đứng ----------
  mark(objs: THREE.Object3D[]) {
    for (const o of [...this.marker.children]) this.marker.remove(o);
    for (const o of objs) {
      const b = this.boxOf(o);
      if (b.isEmpty()) continue;
      const s = b.getSize(V());
      const c = b.getCenter(V());
      const w = THREE.MathUtils.clamp(Math.max(s.x, s.z) * 0.035, 0.015, 0.09);
      const m = w * 2.2;
      const [x0, x1, z0, z1] = [b.min.x - m, b.max.x + m, b.min.z - m, b.max.z + m];
      const y = b.min.y + w / 2 + 0.005;
      for (const [cx, cz, sx, sz] of [
        [c.x, z0, x1 - x0 + w, w],
        [c.x, z1, x1 - x0 + w, w],
        [x0, c.z, w, z1 - z0 + w],
        [x1, c.z, w, z1 - z0 + w],
      ]) {
        const e = this.put(this.boxGeo(1, 1, 1, 0.001), 'mark', { parent: this.marker, x: cx, y, z: cz, shadow: false });
        e.scale.set(sx, w, sz);
      }
    }
    this.invalidate();
  }

  // ---------- nhãn HTML ----------
  label(id: string, text: string | null, at?: THREE.Object3D | THREE.Vector3, o: { dy?: number; tone?: LabelTone; prio?: number; part?: string; owner?: THREE.Object3D } = {}) {
    let l = this.labels.get(id);
    if (text === null) {
      if (l) {
        l.el.remove();
        this.labels.delete(id);
        this.invalidate();
      }
      return;
    }
    if (!l) {
      if (!at) return;
      const el = document.createElement('div');
      el.style.cssText = `position:absolute;left:0;top:0;white-space:nowrap;border-radius:4px;padding:1px 6px;font:500 12px/18px Lexend_500Medium,Lexend,sans-serif;visibility:hidden;will-change:transform`;
      this.overlay.append(el);
      l = { id, el, at, dy: 0, prio: 0, w: 0, h: 0, on: true, text: '', tone: 'plain', alarm: null };
      this.labels.set(id, l);
    }
    if (at) l.at = at;
    l.dy = o.dy ?? l.dy;
    l.prio = o.prio ?? l.prio;
    l.part = o.part ?? l.part;
    l.owner = o.owner ?? l.owner;
    l.tone = o.tone ?? l.tone;
    this.paintLabel(l);
    if (l.text !== text) {
      l.text = text;
      l.el.textContent = text;
      this.measure(l);
    }
    this.invalidate();
  }
  labelState(id: string, o: { on?: boolean; prio?: number; tone?: LabelTone }) {
    const l = this.labels.get(id);
    if (!l) return;
    if (o.on !== undefined) l.on = o.on;
    if (o.prio !== undefined) l.prio = o.prio;
    if (o.tone) l.tone = o.tone;
    this.paintLabel(l);
    this.invalidate();
  }
  /** Đổi chữ và báo động cho nhãn của một bộ phận. Màu báo động thắng màu đang chọn. */
  flag(part: string, text: string | null, alarm: LabelTone | null = null) {
    const l = this.labels.get(`part:${part}`);
    if (!l) return;
    l.alarm = alarm;
    if (text !== null && text !== l.text) {
      l.text = text;
      l.el.textContent = text;
      this.measure(l);
    }
    this.paintLabel(l);
    this.invalidate();
  }
  private paintLabel(l: Label) {
    const c = this.c;
    const t = {
      plain: [c.sheet, c.text, c.line],
      muted: [c.paper, c.muted, c.grid],
      mark: [c.mark, '#3A2800', c.mark],
      court: [c.courtSoft, this.dark ? c.text : c.court, c.court],
      red: [c.redSoft, this.dark ? c.text : c.red, c.red],
      ink: [c.ink, c.onInk, c.ink],
    }[l.alarm ?? l.tone];
    l.el.style.background = t[0];
    l.el.style.color = t[1];
    l.el.style.border = `1px solid ${t[2]}`;
  }
  private measure(l: Label) {
    l.w = l.el.offsetWidth;
    l.h = l.el.offsetHeight;
  }
  /** Toạ độ màn hình của một điểm, null nếu ở sau camera. */
  project(p: THREE.Vector3): { x: number; y: number } | null {
    const v = p.clone().project(this.camera);
    if (v.z > 1) return null;
    return { x: ((v.x + 1) / 2) * this.width, y: ((1 - v.y) / 2) * this.height };
  }
  private placeLabels() {
    const taken: [number, number, number, number][] = [];
    const tmp = V();
    const list = [...this.labels.values()].sort((a, b) => b.prio - a.prio);
    for (const l of list) {
      let pos: { x: number; y: number } | null = null;
      let shown = l.on && !!l.text;
      // Vật bị ẩn thì nhãn của nó cũng ẩn.
      for (let q: THREE.Object3D | null = l.owner ?? ((l.at as THREE.Object3D).isObject3D ? (l.at as THREE.Object3D) : null); q; q = q.parent) if (!q.visible) shown = false;
      if (shown) {
        if ((l.at as THREE.Object3D).isObject3D) {
          const o = l.at as THREE.Object3D;
          pos = this.project(o.getWorldPosition(tmp).add(V(0, l.dy, 0)));
        } else pos = this.project(tmp.copy(l.at as THREE.Vector3).add(V(0, l.dy, 0)));
      }
      let done = false;
      if (pos && pos.x > -40 && pos.x < this.width + 40 && pos.y > -4 && pos.y < this.height + 24) {
        const x = THREE.MathUtils.clamp(pos.x - l.w / 2, 3, Math.max(3, this.width - l.w - 3));
        for (const dy of [0, -l.h - 3, l.h + 3, -2 * l.h - 6, 2 * l.h + 6]) {
          const y = THREE.MathUtils.clamp(pos.y - l.h - 3 + dy, 3, Math.max(3, this.height - l.h - 3));
          if (taken.some((r) => x < r[2] + 2 && x + l.w + 2 > r[0] && y < r[3] + 1 && y + l.h + 1 > r[1])) continue;
          taken.push([x, y, x + l.w, y + l.h]);
          l.el.style.transform = `translate(${Math.round(x)}px,${Math.round(y)}px)`;
          done = true;
          break;
        }
      }
      l.el.style.visibility = done ? 'visible' : 'hidden';
    }
  }

  // ---------- chọn vật ----------
  private partAt(e: PointerEvent): string | null {
    const r = this.canvas.getBoundingClientRect();
    for (const l of this.labels.values()) {
      if (!l.part || l.el.style.visibility !== 'visible') continue;
      const q = l.el.getBoundingClientRect();
      if (e.clientX >= q.left && e.clientX <= q.right && e.clientY >= q.top && e.clientY <= q.bottom) return l.part;
    }
    this.ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), this.camera);
    for (const h of this.ray.intersectObject(this.root, true)) {
      if ((h.object as THREE.LineSegments).isLineSegments) continue;
      let seen = true;
      let part: string | null = null;
      for (let o: THREE.Object3D | null = h.object; o; o = o.parent) {
        if (!o.visible || o.userData.fly || o.userData.pass) seen = false;
        part ??= (o.userData.part as string | undefined) ?? partIdFromName(rawName(o));
      }
      if (seen) return part;
    }
    return null;
  }
  private hover(p: string | null) {
    if (p === this.hovered) return;
    this.hovered = p;
    this.canvas.style.cursor = p ? 'pointer' : 'grab';
    this.onHover?.(p);
  }

  dispose() {
    if (this.dead) return;
    this.dead = true;
    cancelAnimationFrame(this.raf);
    this.tweens = [];
    this.flowItems = [];
    this.namedNodes.clear();
    this.cleanups.forEach((f) => f());
    this.controls.dispose();
    // Gỡ bản sao glTF trước khi dọn để không xoá geometry/material dùng chung trong cache.
    if (this.gltf) this.root.remove(this.gltf);
    this.root.traverse((o) => (o as THREE.InstancedMesh).isInstancedMesh && (o as THREE.InstancedMesh).dispose());
    this.geos.forEach((g) => g.dispose());
    this.mats.forEach((m) => m.dispose());
    this.extra.forEach((x) => x.dispose());
    this.scene.environment = null;
    this.sun.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.canvas.remove();
    this.overlay.remove();
  }
}

/** Giữ một tập vật theo khoá: thêm thì phóng to ra, mất thì thu nhỏ rồi gỡ. */
export class Keyed<T> {
  private live = new Map<string | number, THREE.Object3D>();
  constructor(
    private e: Engine,
    private make: (item: T, parent: THREE.Group) => THREE.Object3D,
    readonly parent: THREE.Group,
  ) {}
  get(key: string | number) {
    return this.live.get(key);
  }
  sync(items: T[], key: (x: T) => string | number, pose: (x: T) => Pose, o: { paint?: (x: T, obj: THREE.Object3D) => void; from?: (x: T) => Pose; exit?: Pose; dur?: number; first?: boolean } = {}) {
    const seen = new Set<string | number>();
    for (const it of items) {
      const k = key(it);
      seen.add(k);
      const p = { s: 1, ...pose(it) };
      let obj = this.live.get(k);
      if (!obj) {
        obj = this.make(it, this.parent);
        this.live.set(k, obj);
        const f = { ...p, s: 0.0001, ...o.from?.(it) };
        obj.position.set(f.x ?? 0, f.y ?? 0, f.z ?? 0);
        obj.scale.setScalar(f.s ?? 0.0001);
      }
      o.paint?.(it, obj);
      this.e.to(obj, p, o.first ? 0 : (o.dur ?? 420));
    }
    for (const [k, obj] of [...this.live])
      if (!seen.has(k)) {
        this.live.delete(k);
        this.e.to(obj, { ...o.exit, s: 0.0001 }, o.first ? 0 : 300, () => obj.removeFromParent());
      }
  }
}

/** Nhiều vật giống nhau, vẽ trong một lần gọi. */
export class Many {
  readonly mesh: THREE.InstancedMesh;
  private m = new THREE.Matrix4();
  private col = new THREE.Color();
  constructor(private e: Engine, geo: THREE.BufferGeometry, max: number, o: { parent?: THREE.Object3D; part?: string; shadow?: boolean } = {}) {
    this.mesh = new THREE.InstancedMesh(geo, e.keep(new THREE.MeshLambertMaterial({ color: '#ffffff' })), max);
    this.mesh.castShadow = o.shadow ?? true;
    this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    if (o.part) this.mesh.userData.part = o.part;
    (o.parent ?? e.root).add(this.mesh);
  }
  set(i: number, x: number, y: number, z: number, p: Paint, sx = 1, sy = sx, sz = sx) {
    this.mesh.setMatrixAt(i, this.m.makeScale(sx, sy, sz).setPosition(x, y, z));
    this.mesh.setColorAt(i, this.col.set(this.e.paint[p]));
  }
  done(count: number) {
    this.mesh.count = count;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    this.mesh.boundingBox = null;
    this.mesh.boundingSphere = null;
    this.e.invalidate();
  }
}
export { THREE, V };
