import React from 'react';
import { TextInput } from 'react-native';
import { font, radius, useTheme } from '@/theme';
import { CODE_LINE, CODE_SIZE } from './CodeBlock';
import type { EditorProps } from './CodeEditor.types';

/** Bản native: ô nhập chữ đơn giản. Bản web dùng CodeMirror (CodeEditor.web.tsx). */
export function CodeEditor({ value, onChange, label, height = 420 }: EditorProps) {
  const { c } = useTheme();
  return (
    <TextInput
      multiline
      value={value}
      onChangeText={onChange}
      accessibilityLabel={label}
      autoCapitalize="none"
      autoCorrect={false}
      spellCheck={false}
      textAlignVertical="top"
      style={{ height, padding: 12, borderRadius: radius.sheet, backgroundColor: c.code, color: c.codeText, fontFamily: font.mono, fontSize: CODE_SIZE, lineHeight: CODE_LINE }}
    />
  );
}
