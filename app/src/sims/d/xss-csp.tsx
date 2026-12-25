import React, { useState } from 'react';
import { View } from 'react-native';
import { radius, useTheme } from '../../theme';
import { Caption, Chip, Panel, Row, Segmented, Toggle, Txt } from '../../ui';
import { Stat, Stats } from '../b/kit';
import { INPUTS, render, type Context, type Input } from './xss-csp.logic.ts';

const RESULT = {
  data: { label: 'chỉ là chữ', tone: 'court' },
  markup: { label: 'thành thẻ HTML', tone: 'mark' },
  inert: { label: 'thành thẻ, mã không chạy', tone: 'mark' },
  ran: { label: 'thành mã và đã chạy', tone: 'red' },
  blocked: { label: 'thành mã, CSP chặn lại', tone: 'mark' },
} as const;

export function XssCsp() {
  const { c } = useTheme();
  const [input, setInput] = useState<Input>('event');
  const [context, setContext] = useState<Context>('text');
  const [encode, setEncode] = useState(false);
  const [csp, setCsp] = useState(false);
  const [httpOnly, setHttpOnly] = useState(false);
  const r = render(input, context, { encode, csp, httpOnly });
  const box = (text: string) => (
    <View style={{ backgroundColor: c.code, borderRadius: radius.sheet, padding: 10 }}>
      <Txt v="mono" style={{ color: c.codeText }}>{text}</Txt>
    </View>
  );
  return (
    <Panel>
      <Txt v="small" strong>Bình luận khách gửi lên (mẫu ký hiệu)</Txt>
      <Segmented label="Bình luận" value={input} onChange={setInput} options={(Object.keys(INPUTS) as Input[]).map((k) => ({ value: k, label: INPUTS[k].label }))} />
      {box(INPUTS[input].text)}
      <Txt v="small" strong>Chỗ đặt vào trang</Txt>
      <Segmented label="Chỗ đặt vào trang" value={context} onChange={setContext} options={[{ value: 'text', label: 'Chữ trong HTML' }, { value: 'attr', label: 'Trong thuộc tính' }, { value: 'raw', label: 'HTML thô (innerHTML)' }]} />
      <Row gap={16}>
        <Toggle label="Mã hóa đầu ra" value={encode} onChange={setEncode} />
        <Toggle label="CSP script-src 'self'" value={csp} onChange={setCsp} />
        <Toggle label="Cookie HttpOnly" value={httpOnly} onChange={setHttpOnly} />
      </Row>
      <Txt v="small" strong>Trình duyệt nhận</Txt>
      {box(r.html)}
      <Row>
        <Txt v="small">Trình duyệt coi phần của khách là:</Txt>
        <Chip label={RESULT[r.result].label} tone={RESULT[r.result].tone} />
      </Row>
      <Stats>
        <Stat label="Mã lạ chạy" value={r.result === 'ran' ? 'có' : 'không'} tone={r.result === 'ran' ? 'red' : 'court'} />
        <Stat label="Mã đọc được cookie" value={r.cookieRead ? 'có' : 'không'} tone={r.cookieRead ? 'red' : 'court'} />
      </Stats>
      <Caption tone={RESULT[r.result].tone === 'court' ? 'court' : RESULT[r.result].tone}>{r.why}</Caption>
      <Txt v="small" tone="muted">Mô hình tra bảng, không chạy gì cả. Bỏ qua URL, CSS, nonce và Trusted Types. Muốn cho phép định dạng thì dùng thư viện làm sạch HTML.</Txt>
    </Panel>
  );
}
