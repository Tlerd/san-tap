import { SIMS as A } from './a';
import { SIMS as B } from './b';
import type { SimDef } from './types';

export const SIMS: SimDef[] = [...A, ...B];
export const simById = (id: string): SimDef | undefined => SIMS.find((s) => s.id === id);
