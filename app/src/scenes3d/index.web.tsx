import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useTheme } from '../theme';
import { Txt } from '../ui';
import { textOf } from './content';
import { Fallback } from './Fallback';
import type { SceneDef, SceneProps } from './types';

export { SCENES } from './content';

/* eslint-disable @typescript-eslint/no-explicit-any */
const LOAD: Record<string, () => Promise<{ scene: SceneDef<any> }>> = {
  'computer-anatomy': () => import('./computer-anatomy'),
  'memory-tower': () => import('./memory-tower'),
  'request-journey': () => import('./request-journey'),
  'dependency-rings': () => import('./dependency-rings'),
  'vm-vs-container': () => import('./vm-vs-container'),
  'k8s-cluster': () => import('./k8s-cluster'),
  'cloud-datacenter': () => import('./cloud-datacenter'),
  'load-balancer-3d': () => import('./load-balancer-3d'),
  'hash-ring': () => import('./hash-ring'),
  'leader-election': () => import('./leader-election'),
  'browser-layers': () => import('./browser-layers'),
  'defense-layers': () => import('./defense-layers'),
  'git-graph': () => import('./git-graph'),
  'process-threads': () => import('./process-threads'),
  'disk-storage': () => import('./disk-storage'),
  'data-structures': () => import('./data-structures'),
  'object-blocks': () => import('./object-blocks'),
  'mvc-request': () => import('./mvc-request'),
  'btree-index': () => import('./btree-index'),
  'mvcc-rows': () => import('./mvcc-rows'),
  'auth-flow': () => import('./auth-flow'),
  'event-loop': () => import('./event-loop'),
  'render-pipeline': () => import('./render-pipeline'),
  'cache-layers': () => import('./cache-layers'),
  'message-queue': () => import('./message-queue'),
  'traffic-guard': () => import('./traffic-guard'),
  'api-contract': () => import('./api-contract'),
  'crypto-keys': () => import('./crypto-keys'),
  'attack-paths': () => import('./attack-paths'),
  'delivery-pipeline': () => import('./delivery-pipeline'),
  'observability': () => import('./observability'),
  'replication-log': () => import('./replication-log'),
  'llm-agent': () => import('./llm-agent'),
};

let webgl: boolean | null = null;
function hasWebGL(): boolean {
  if (webgl !== null) return webgl;
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    webgl = !!gl;
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
  } catch {
    webgl = false;
  }
  return webgl;
}

type Ready = { id: string; El: React.ComponentType<SceneProps & { onFail: (note?: string) => void }> };

export const Scene3D: React.ComponentType<SceneProps> = (p) => {
  const { c } = useTheme();
  const [ready, setReady] = useState<Ready | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const { id } = p;

  useEffect(() => {
    let live = true;
    setFailed(null);
    if (!hasWebGL()) {
      setFailed('Trình duyệt này chưa bật WebGL, nên phần 3D được thay bằng chữ.');
      return;
    }
    const get: Promise<Ready['El']> =
      id === 'tower'
        ? import('./tower').then((m) => m.Tower)
        : Promise.all([import('./Stage'), LOAD[id]?.() ?? Promise.reject(new Error('unknown scene'))]).then(([m, d]) => m.stageOf(d.scene));
    get.then(
      (El) => live && setReady({ id, El }),
      () => live && setFailed('Không tải được phần 3D. Kiểm tra mạng rồi tải lại trang.'),
    );
    return () => {
      live = false;
    };
  }, [id]);

  if (!textOf(id)) return <Txt tone="red">{`Chưa có cảnh 3D tên "${id}".`}</Txt>;
  if (failed) return <Fallback {...p} note={failed} />;
  if (!ready || ready.id !== id)
    return (
      <View style={{ height: p.height ?? (id === 'tower' ? 560 : 420), alignItems: 'center', justifyContent: 'center', backgroundColor: c.paper }}>
        <Txt v="small" tone="muted">Đang dựng cảnh 3D…</Txt>
      </View>
    );
  return <ready.El {...p} onFail={(note) => setFailed(note ?? 'Trình duyệt đã ngắt WebGL, nên phần 3D được thay bằng chữ. Tải lại trang để thử lại.')} />;
};
