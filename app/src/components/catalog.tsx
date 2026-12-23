import React, { createContext, useContext, useEffect } from 'react';
import { api } from '@/lib/api';
import { useLoad } from '@/lib/hooks';
import type { Catalog, LessonRef, Track } from '@/lib/types';

type Value = { catalog: Catalog | null; error: Error | null; reload: () => Promise<void> };
const Ctx = createContext<Value>({ catalog: null, error: null, reload: async () => {} });

export function CatalogProvider({ children }: { children: React.ReactNode }) {
  const { data, error, reload } = useLoad(api.catalog, 'catalog');
  return <Ctx.Provider value={{ catalog: data, error, reload }}>{children}</Ctx.Provider>;
}

/** `fresh`: tải lại khi trang mở ra, vì tiến độ có thể vừa đổi ở trang khác. */
export function useCatalog(fresh = false) {
  const v = useContext(Ctx);
  const { reload } = v;
  const has = v.catalog !== null;
  useEffect(() => {
    if (fresh && has) void reload();
    // Chỉ chạy lúc mở trang.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return v;
}

export const trackPct = (t: Track) => (t.lessons.length ? t.lessons.reduce((s, l) => s + unit(l.progress.pct), 0) / t.lessons.length : 0);
/** Server có thể trả 0..1 hoặc 0..100. */
export const unit = (pct: number) => (pct > 1 ? pct / 100 : pct);
export const doneCount = (t: Track) => t.lessons.filter((l) => l.progress.status === 'done').length;
export const lessonsOf = (tracks: Track[]): LessonRef[] => tracks.flatMap((t) => t.lessons);
