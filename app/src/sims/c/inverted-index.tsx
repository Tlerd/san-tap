import React, { useState } from 'react';
import { TextInput, View } from 'react-native';
import { font, radius, space, useTheme } from '../../theme';
import { Btn, Caption, Panel, Row, Segmented, Toggle, Txt } from '../../ui';
import { DOCS, search, tokens } from './inverted-index.logic.ts';

const SAMPLES = ['cầu lông', 'cau long', 'sân bình thạnh', 'cầu lông thủ đức'];

export function InvertedIndex() {
  const { c } = useTheme();
  const [query, setQuery] = useState('cau long');
  const [folded, setFolded] = useState(false);
  const [all, setAll] = useState<'and' | 'or'>('and');
  const r = search(query, folded, all === 'and');
  const found = r.hits.map((h) => h.id);

  const missing = r.terms.find((t) => !t.postings.length);
  let text = 'Gõ một câu tìm. Hệ thống tra từng từ trong index, không đọc lại cả năm mô tả.';
  if (r.terms.length)
    text = !r.hits.length
      ? missing
        ? `Từ "${missing.term}" không có trong index${all === 'and' ? ', nên giao với nó ra rỗng' : ''}.${folded ? '' : ' Thử bật bỏ dấu.'}`
        : 'Mỗi từ đều có mô tả chứa nó, nhưng không mô tả nào chứa đủ cả. Thử chế độ OR.'
      : `${all === 'and' ? 'Giao' : 'Hợp'} ${r.terms.length} posting list ra ${r.hits.length} sân. ${folded ? 'Đã bỏ dấu nên gõ không dấu vẫn thấy, đổi lại "cầu" và "cau" thành một.' : 'Giữ dấu nên "cau" và "cầu" là hai từ khác nhau.'}`;

  return (
    <Panel>
      <Txt v="small" strong>Câu tìm</Txt>
      <TextInput
        accessibilityLabel="Câu tìm"
        value={query}
        onChangeText={setQuery}
        maxLength={60}
        autoCapitalize="none"
        style={{ fontFamily: font.body, fontSize: 16, color: c.text, borderWidth: 1.5, borderColor: c.line, borderRadius: radius.control, padding: space.sm, minWidth: 0 }}
      />
      <Row>
        {SAMPLES.map((q) => (
          <Btn key={q} small label={q} onPress={() => setQuery(q)} />
        ))}
      </Row>
      <Toggle label="Bỏ dấu khi lập index và khi tìm" value={folded} onChange={setFolded} />
      <Segmented label="Cách ghép từ" value={all} onChange={setAll} options={[{ value: 'and', label: 'AND: đủ mọi từ' }, { value: 'or', label: 'OR: có từ nào cũng được' }]} />
      <View style={{ gap: 4 }}>
        <Txt v="small" strong>Posting list của từng từ (số sân × số lần)</Txt>
        {r.terms.map((t) => (
          <Txt key={t.term} v="mono">{`${t.term} → ${t.postings.length ? t.postings.map((p) => `#${p.doc}×${p.tf}`).join(' ') : '(rỗng)'}${t.postings.length ? `  idf ${t.idf.toFixed(2)}` : ''}`}</Txt>
        ))}
      </View>
      <View style={{ gap: 4 }}>
        <Txt v="small" strong>Kết quả, điểm cao trước</Txt>
        {r.hits.length === 0 ? <Txt v="small" tone="muted">Không có sân nào.</Txt> : null}
        {r.hits.map((h) => (
          <Txt key={h.id} v="small">{`#${h.id} · điểm ${h.score.toFixed(2)} · ${DOCS[h.id - 1].text}`}</Txt>
        ))}
      </View>
      <Caption tone={r.terms.length && !r.hits.length ? 'red' : 'mark'}>{text}</Caption>
      <View style={{ gap: 6 }}>
        <Txt v="small" strong>Mô tả đã tách từ</Txt>
        {DOCS.map((d) => (
          <View key={d.id} style={{ borderLeftWidth: found.includes(d.id) ? 4 : 1, borderColor: found.includes(d.id) ? c.court : c.line, paddingLeft: space.sm }}>
            <Txt v="small">{`${found.includes(d.id) ? '✓ ' : ''}#${d.id} ${d.text}`}</Txt>
            <Txt v="small" tone="muted">{tokens(d.text, folded).join(' · ')}</Txt>
          </View>
        ))}
      </View>
      <Txt v="small" tone="muted">
        Đơn giản hóa: mỗi âm tiết là một từ (tiếng Việt thật nên tách từ ghép như "cầu lông"), không bỏ từ phổ biến, không xét vị trí. Điểm = số lần xuất hiện × idf, idf = ln(1 + số mô tả / số mô tả có từ đó). Công cụ thật dùng BM25, có thêm độ dài tài liệu.
      </Txt>
    </Panel>
  );
}
