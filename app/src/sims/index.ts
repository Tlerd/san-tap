import { SIMS as A } from './a';
import { SIMS as B } from './b';
import { SIMS as C } from './c';
import { SIMS as D } from './d';
import type { SimDef } from './types';

export const SIMS: SimDef[] = [...A, ...B, ...C, ...D];
export const simById = (id: string): SimDef | undefined => SIMS.find((s) => s.id === id);
