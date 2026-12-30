/** Đường tín hiệu nào đang chạy trong cảnh cụm Kubernetes. */
import type { Cluster } from './k8s.ts';

export type Traffic = 'ok' | 'lost' | 'off';
/**
 * traffic: Service chỉ nhìn cờ "sẵn sàng". Node chết mà chưa ai biết thì request vẫn đi vào đó ('lost').
 * heartbeat: kubelet chỉ báo cáo được khi node còn sống.
 */
export function signals(c: Cluster): { traffic: Traffic; heartbeat: boolean }[] {
  return c.nodes.map((n) => {
    const listed = c.pods.some((p) => p.node === n.id && p.phase === 'Running' && p.ready);
    return { traffic: !listed ? 'off' : n.alive ? 'ok' : 'lost', heartbeat: n.alive };
  });
}
