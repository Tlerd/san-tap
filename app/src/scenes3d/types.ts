import type React from 'react';
import type { Tone } from '../theme';
import type { Engine, THREE, View } from './engine';

export type SceneProps = { id: string; props?: Record<string, unknown>; height?: number; onNavigate?: (trackId: string) => void };
export type Counter = { label: string; value: string; tone?: Tone };
export type Status = { text: string; tone?: Tone; counters?: Counter[] };
export type Built<S> = {
  update: (s: S, first: boolean) => void;
  parts: Record<string, THREE.Object3D>;
  view: View;
  /** Góc nhìn cả cảnh khi nó đổi theo trạng thái. */
  homeView?: (s: S) => View;
  /** Góc nhìn riêng khi soi một bộ phận. */
  views?: Record<string, View>;
  /** Điểm gói tin đi qua, mặc định là đỉnh của bộ phận. */
  anchors?: Record<string, THREE.Vector3>;
  /** Chỗ đặt nhãn, mặc định là đỉnh giữa bộ phận. */
  labelAt?: Record<string, THREE.Vector3>;
  /** Bộ phận nhỏ, chỉ hiện nhãn khi đang được soi. */
  quiet?: string[];
  /** Khung nhìn cả cảnh, mặc định là mọi thứ trong cảnh. */
  home?: (s: S) => THREE.Box3;
  /** Khung nhỏ nhất khi soi bộ phận, để không dí sát quá. */
  minFocus?: number;
};
export type Setter<S> = (f: (s: S) => S) => void;
export type SceneDef<S> = {
  /** Id file glTF trong /models/<model>.glb (tải bằng GLTFLoader + MeshoptDecoder). */
  model?: string;
  init: (props: Record<string, unknown>) => S;
  build: (e: Engine, first: S) => Built<S>;
  status: (s: S) => Status;
  Actions: React.ComponentType<{ s: S; set: Setter<S>; engine: () => Engine | null }>;
  /** Mô phỏng theo nhịp: vỏ ngoài lo nút Chạy, Từng bước. Tự dừng khi `settled`. */
  sim?: { step: (s: S) => S; ms: number; settled: (s: S) => boolean; auto?: boolean; shown?: (s: S) => boolean };
  /** Bấm vào vật khi đang ở phần thử. Trả null thì mở thông tin bộ phận. */
  pick?: (s: S, id: string) => S | null;
  /** Đổi giá trị này thì camera soi lại. */
  viewKey?: (s: S) => string;
  /** Trạng thái cần có để nhìn thấy bộ phận, ví dụ mở nắp CPU. */
  reveal?: (s: S, id: string) => S;
};
/** Mỗi file cảnh export `scene`. */
export const defineScene = <S,>(d: SceneDef<S>): SceneDef<S> => d;
