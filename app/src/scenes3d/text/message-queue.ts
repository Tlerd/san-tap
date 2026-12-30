import type { SceneText } from '../content.ts';

/** Bản nháp: người dựng cảnh viết lại toàn bộ. */
export const text: SceneText = {
  id: 'message-queue',
  title: 'message-queue',
  hint: 'Cảnh đang được dựng.',
  steps: [],
  parts: [{ id: 'main', name: 'Cảnh đang được dựng', label: 'Đang dựng', does: 'Cảnh này đang được dựng.', fact: 'Sắp có.' }],
};
