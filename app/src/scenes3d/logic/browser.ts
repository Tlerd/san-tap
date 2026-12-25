/** Đổi một thứ trên trang thì trình duyệt phải làm lại những tầng nào (thường gặp). */
export type Change = 'none' | 'text' | 'width' | 'color' | 'transform';
export type Stage = 'html' | 'dom' | 'style' | 'layout' | 'paint' | 'composite';

const REDO: Record<Change, Stage[]> = {
  none: [],
  text: ['dom', 'layout', 'paint', 'composite'],
  width: ['layout', 'paint', 'composite'],
  color: ['paint', 'composite'],
  // Chỉ đúng khi phần tử đã có lớp ghép riêng.
  transform: ['composite'],
};
export const redo = (c: Change): Stage[] => REDO[c];
