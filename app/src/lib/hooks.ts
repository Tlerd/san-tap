import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, type LayoutChangeEvent } from 'react-native';
import { ApiError } from './api';

export const isWeb = Platform.OS === 'web';
export const messageOf = (e: unknown) => (e instanceof Error ? e.message : 'Có lỗi lạ. Hãy tải lại trang.');

/** Tải dữ liệu, giữ bản cũ trong lúc tải lại, bỏ câu trả lời tới muộn. */
export function useLoad<T>(load: () => Promise<T>, key: string) {
  const [state, setState] = useState<{ key: string; data: T | null; error: ApiError | Error | null }>({ key, data: null, error: null });
  const turn = useRef(0);
  const loadRef = useRef(load);
  useEffect(() => {
    loadRef.current = load;
  });
  const reload = useCallback(async () => {
    const mine = ++turn.current;
    try {
      const data = await loadRef.current();
      if (mine === turn.current) setState({ key, data, error: null });
    } catch (e) {
      if (mine === turn.current) setState((s) => ({ key, data: s.key === key ? s.data : null, error: e as Error }));
    }
  }, [key]);
  useEffect(() => {
    void reload();
    return () => {
      turn.current++;
    };
  }, [reload]);
  const setData = useCallback((f: (d: T) => T) => setState((s) => (s.data ? { ...s, data: f(s.data) } : s)), []);
  const fresh = state.key === key;
  return { data: fresh ? state.data : null, error: fresh ? state.error : null, reload, setData };
}

export type SaveStatus = 'idle' | 'saving' | 'saved' | 'error';

/** Lưu sau khi ngừng gõ. Rời trang hay đổi phần thì lưu ngay phần còn dở. */
export function useAutosave(save: (text: string, leaving: boolean) => Promise<unknown>, delay = 800) {
  const [status, setStatus] = useState<SaveStatus>('idle');
  const saveRef = useRef(save);
  useEffect(() => {
    saveRef.current = save;
  });
  const m = useRef({ pending: null as string | null, busy: false, alive: true, timer: undefined as ReturnType<typeof setTimeout> | undefined });

  const flush = useCallback(async (leaving = false) => {
    const s = m.current;
    clearTimeout(s.timer);
    if (s.busy && !leaving) return;
    s.busy = true;
    while (s.pending !== null) {
      const text = s.pending;
      s.pending = null;
      if (s.alive) setStatus('saving');
      try {
        await saveRef.current(text, leaving);
        if (s.alive && s.pending === null) setStatus('saved');
      } catch {
        s.pending ??= text;
        if (s.alive) {
          setStatus('error');
          s.timer = setTimeout(() => void flush(), 5000);
        }
        break;
      }
    }
    s.busy = false;
  }, []);

  const change = useCallback(
    (text: string) => {
      const s = m.current;
      s.pending = text;
      clearTimeout(s.timer);
      s.timer = setTimeout(() => void flush(), delay);
    },
    [flush, delay],
  );
  /** Bỏ phần chờ lưu, ví dụ khi vừa gửi chính code đó đi chạy. */
  const drop = useCallback(() => {
    m.current.pending = null;
    clearTimeout(m.current.timer);
  }, []);

  useEffect(() => {
    const s = m.current;
    s.alive = true;
    const bye = () => void flush(true);
    if (isWeb) window.addEventListener('pagehide', bye);
    return () => {
      s.alive = false;
      if (isWeb) window.removeEventListener('pagehide', bye);
      void flush(true);
    };
  }, [flush]);
  return { status, change, flush, drop };
}

export function useWidth(): [number, (e: LayoutChangeEvent) => void] {
  const [w, setW] = useState(0);
  return [w, useCallback((e: LayoutChangeEvent) => setW(Math.round(e.nativeEvent.layout.width)), [])];
}

export function useTitle(title: string) {
  useEffect(() => {
    if (isWeb) document.title = `${title} | Sân Tập`;
  }, [title]);
}

export function useKeys(handler: (e: KeyboardEvent) => void) {
  const ref = useRef(handler);
  useEffect(() => {
    ref.current = handler;
  });
  useEffect(() => {
    if (!isWeb) return;
    const on = (e: KeyboardEvent) => ref.current(e);
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, []);
}
