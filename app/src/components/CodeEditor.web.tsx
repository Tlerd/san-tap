import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
import { css } from '@codemirror/lang-css';
import { go } from '@codemirror/lang-go';
import { html } from '@codemirror/lang-html';
import { javascript } from '@codemirror/lang-javascript';
import { PostgreSQL, sql } from '@codemirror/lang-sql';
import { yaml } from '@codemirror/lang-yaml';
import { HighlightStyle, bracketMatching, indentOnInput, indentUnit, syntaxHighlighting } from '@codemirror/language';
import { EditorState, StateEffect, StateField, type Extension } from '@codemirror/state';
import { Decoration, EditorView, drawSelection, highlightActiveLine, highlightActiveLineGutter, highlightSpecialChars, keymap, lineNumbers, type DecorationSet } from '@codemirror/view';
import { tags as t } from '@lezer/highlight';
import React, { useEffect, useRef } from 'react';
import { font, useTheme } from '@/theme';
import { SYNTAX } from './CodeBlock';
import type { EditorProps } from './CodeEditor.types';

const LANG: Record<string, () => Extension> = {
  go: () => [go(), indentUnit.of('\t')],
  sql: () => sql({ dialect: PostgreSQL }),
  javascript: () => javascript(),
  typescript: () => javascript({ typescript: true }),
  html: () => html(),
  // Chỉ CSS tô tên thuộc tính: ở Go và JS, thẻ này là mọi trường của object.
  css: () => [css(), syntaxHighlighting(HighlightStyle.define([{ tag: t.propertyName, color: SYNTAX.key }]))],
  yaml: () => yaml(),
};

const style = HighlightStyle.define([
  { tag: [t.comment], color: SYNTAX.comment },
  { tag: [t.string, t.special(t.string), t.character], color: SYNTAX.string },
  { tag: [t.number, t.bool, t.null], color: SYNTAX.number },
  { tag: [t.keyword, t.controlKeyword, t.definitionKeyword, t.moduleKeyword, t.operatorKeyword], color: SYNTAX.keyword },
  { tag: [t.typeName, t.className, t.namespace, t.standard(t.typeName), t.labelName], color: SYNTAX.type },
  { tag: [t.tagName], color: SYNTAX.keyword },
  { tag: [t.function(t.variableName), t.function(t.definition(t.variableName)), t.function(t.propertyName)], color: SYNTAX.fn },
  { tag: [t.definition(t.propertyName), t.attributeName], color: SYNTAX.key },
]);

const setErrors = StateEffect.define<number[]>();
const errorMark = Decoration.line({ class: 'cm-badline' });
const errors = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(marks, tr) {
    let next = marks.map(tr.changes);
    for (const e of tr.effects)
      if (e.is(setErrors)) {
        const lines = [...new Set(e.value)].filter((n) => n >= 1 && n <= tr.state.doc.lines).sort((a, b) => a - b);
        next = Decoration.set(lines.map((n) => errorMark.range(tr.state.doc.line(n).from)));
      }
    return next;
  },
  provide: (f) => EditorView.decorations.from(f),
});

export function CodeEditor({ value, onChange, onRun, lang, label, errorLines, height = 420 }: EditorProps) {
  const { c } = useTheme();
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  const cb = useRef({ onChange, onRun });
  useEffect(() => {
    cb.current = { onChange, onRun };
  });

  useEffect(() => {
    const theme = EditorView.theme(
      {
        '&': { backgroundColor: c.code, color: c.codeText, height: '100%', fontSize: '13.5px' },
        '&.cm-focused': { outline: `3px solid ${c.mark}`, outlineOffset: '1px' },
        '.cm-scroller': { fontFamily: `${font.mono}, Consolas, monospace`, lineHeight: '23px', overflow: 'auto' },
        '.cm-content': { caretColor: c.mark, padding: '10px 0' },
        '.cm-cursor': { borderLeftColor: c.mark, borderLeftWidth: '2px' },
        '.cm-gutters': { backgroundColor: c.code, color: SYNTAX.comment, border: 'none', paddingRight: '6px' },
        '.cm-activeLine': { backgroundColor: 'rgba(237,235,250,0.07)' },
        '.cm-activeLineGutter': { backgroundColor: 'transparent', color: c.mark },
        '.cm-badline': { backgroundColor: 'rgba(255,138,152,0.24)' },
        '&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, .cm-selectionBackground': { background: 'rgba(183,166,255,0.35)' },
        '&.cm-focused .cm-matchingBracket': { backgroundColor: 'rgba(92,208,168,0.35)', color: 'inherit' },
      },
      { dark: true },
    );
    const v = new EditorView({
      parent: host.current!,
      state: EditorState.create({
        doc: value,
        extensions: [
          lineNumbers(),
          highlightActiveLineGutter(),
          highlightSpecialChars(),
          history(),
          drawSelection(),
          indentOnInput(),
          bracketMatching(),
          highlightActiveLine(),
          EditorState.tabSize.of(4),
          syntaxHighlighting(style),
          errors,
          keymap.of([{ key: 'Mod-Enter', run: () => (cb.current.onRun(), true) }, indentWithTab, ...defaultKeymap.filter((k) => k.key !== 'Mod-Enter'), ...historyKeymap]),
          LANG[lang]?.() ?? [],
          EditorView.contentAttributes.of({ 'aria-label': label, spellcheck: 'false', autocorrect: 'off', autocapitalize: 'off' }),
          EditorView.updateListener.of((u) => {
            if (u.docChanged) cb.current.onChange(u.state.doc.toString());
          }),
          theme,
        ],
      }),
    });
    view.current = v;
    return () => v.destroy();
    // Đổi ngôn ngữ hay giao diện thì dựng lại, chữ lấy từ value hiện tại.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang, label, c]);

  useEffect(() => {
    const v = view.current;
    if (v && v.state.doc.toString() !== value) v.dispatch({ changes: { from: 0, to: v.state.doc.length, insert: value } });
  }, [value]);

  useEffect(() => {
    view.current?.dispatch({ effects: setErrors.of(errorLines ?? []) });
  }, [errorLines]);

  return <div ref={host} style={{ height, borderRadius: 4, overflow: 'visible' }} />;
}
