import type React from 'react';

export type SimProps = { props?: Record<string, unknown> };
export type SimDef = { id: string; title: string; hint: string; Component: React.ComponentType<SimProps> };
