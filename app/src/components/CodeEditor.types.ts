export type EditorProps = {
  value: string;
  onChange: (code: string) => void;
  onRun: () => void;
  lang: string;
  label: string;
  /** Các dòng có lỗi biên dịch, đếm từ 1. */
  errorLines?: number[];
  height?: number;
};
