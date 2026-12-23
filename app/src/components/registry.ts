import { useCallback, useEffect, useState } from 'react';
import type React from 'react';
import type { SimDef } from '@/sims/types';

type SceneProps = { id: string; props?: Record<string, unknown>; height?: number; onNavigate?: (trackId: string) => void };
type Scenes = { list: { id: string; title: string; hint: string }[]; Scene3D: React.ComponentType<SceneProps> };

// import() tách mô phỏng và three.js ra khỏi gói tải đầu tiên.
let sims: Promise<SimDef[]> | undefined;
let scenes: Promise<Scenes> | undefined;
let simsReady: SimDef[] | null = null;
let scenesReady: Scenes | null = null;

const loadSims = () =>
  (sims ??= import('@/sims').then((m) => (simsReady = m.SIMS)));
const loadScenes = () =>
  (scenes ??= import('@/scenes3d').then((m) => (scenesReady = { list: m.SCENES, Scene3D: m.Scene3D })));

function useLazy<T>(start: () => Promise<T>, ready: () => T | null, forget: () => void, when: boolean) {
  const [value, setValue] = useState<T | null>(ready);
  const [error, setError] = useState(false);
  const [turn, setTurn] = useState(0);
  useEffect(() => {
    if (!when || value) return;
    let live = true;
    start().then(
      (v) => live && setValue(v),
      () => {
        forget();
        if (live) setError(true);
      },
    );
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [when, turn]);
  const retry = useCallback(() => {
    setError(false);
    setTurn((t) => t + 1);
  }, []);
  return { value, error, retry };
}

export const useSims = (when = true) => useLazy(loadSims, () => simsReady, () => (sims = undefined), when);
export const useScenes = (when = true) => useLazy(loadScenes, () => scenesReady, () => (scenes = undefined), when);
