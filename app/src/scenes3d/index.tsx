import React from 'react';
import { Fallback } from './Fallback';
import type { SceneProps } from './types';

export { SCENES } from './content';

/** Native chưa vẽ 3D: hiện các bước và bộ phận bằng chữ. */
export const Scene3D: React.ComponentType<SceneProps> = (p) => <Fallback {...p} />;
