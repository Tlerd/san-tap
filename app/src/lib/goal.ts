import { useState } from 'react';
import { isWeb } from './hooks';

const KEY = 'santap.goal';
// Bản native chưa có kho lưu trên máy: chỉ nhớ trong lúc app còn mở.
let kept: string | null = null;

const read = () => {
  try {
    return isWeb ? localStorage.getItem(KEY) : kept;
  } catch {
    return kept;
  }
};

/** Hướng học đã chọn, lưu trên máy này. */
export function useGoal(): [string | null, (goal: string) => void] {
  const [goal, setGoal] = useState(read);
  return [
    goal,
    (next) => {
      kept = next;
      try {
        if (isWeb) localStorage.setItem(KEY, next);
      } catch {
        // Trình duyệt chặn lưu thì lựa chọn vẫn đúng trong phiên này.
      }
      setGoal(next);
    },
  ];
}
