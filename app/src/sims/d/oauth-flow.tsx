import React, { useState } from 'react';
import { Btn, Caption, Panel, Row, Segmented, Toggle, Txt } from '../../ui';
import type { SimProps } from '../types';
import { Controls, Node, Timeline, useCursor } from '../b/kit';
import { codeFlow, refresh, session, steal, type Attack, type Session } from './oauth-flow.logic.ts';

function CodeFlow() {
  const [attack, setAttack] = useState<Attack>('none');
  const [state, setState] = useState(true);
  const [pkce, setPkce] = useState(true);
  const [exact, setExact] = useState(true);
  const flow = codeFlow(attack, { state, pkce, exact });
  const { at, runner, reset } = useCursor(flow.steps.length, `${attack}-${state}-${pkce}-${exact}`, 1100);
  const done = at >= flow.steps.length;
  const now = at ? flow.steps[at - 1] : null;
  const verdict = { ok: 'Đăng nhập đúng người', blocked: 'Bị chặn', leaked: 'Code bị lộ', takeover: 'Mất tài khoản', 'wrong-account': 'Vào nhầm tài khoản kẻ gian' }[flow.outcome];
  return (
    <>
      <Segmented label="Tình huống" value={attack} onChange={setAttack} options={[{ value: 'none', label: 'Đăng nhập thường' }, { value: 'leak', label: 'Lấy cắp code' }, { value: 'redirect', label: 'Đổi redirect_uri' }, { value: 'csrf', label: 'Gài code (CSRF)' }]} />
      <Row gap={16}>
        <Toggle label="state" value={state} onChange={setState} />
        <Toggle label="PKCE" value={pkce} onChange={setPkce} />
        <Toggle label="redirect_uri khớp chính xác" value={exact} onChange={setExact} />
      </Row>
      <Row style={{ alignItems: 'stretch' }}>
        {(['Trình duyệt', 'App server', 'Identity provider', 'Kẻ gian'] as const)
          .filter((a) => a !== 'Kẻ gian' || attack !== 'none')
          .map((a) => (
            <Node key={a} title={a} status={now?.who === a ? 'đang làm' : 'chờ'} tone={now?.who === a ? (now.bad ? 'red' : 'ink') : 'muted'} />
          ))}
      </Row>
      <Timeline items={flow.steps.slice(0, at)} empty="Bấm Bước để đi từng chặng." />
      <Controls runner={runner} onReset={reset} />
      <Caption tone={!done ? 'mark' : flow.outcome === 'ok' || flow.outcome === 'blocked' ? 'court' : 'red'}>
        {done ? `${verdict}. ${flow.why}` : now ? `Bước ${at}/${flow.steps.length}: ${now.who}.` : 'Chọn tình huống, tắt một lớp bảo vệ, rồi đoán kết quả trước khi chạy.'}
      </Caption>
    </>
  );
}

function Rotation() {
  const [rotate, setRotate] = useState(true);
  const [detect, setDetect] = useState(true);
  const [s, setS] = useState<Session>(session);
  const o = { rotate, detect };
  const reset = () => setS(session());
  const lastLine = s.log[s.log.length - 1];
  let text = 'App giữ refresh token R1. Cho kẻ gian chép nó, rồi để hai bên lần lượt dùng.';
  if (s.revoked) text = 'Dùng lại token cũ là dấu hiệu có hai người giữ token. Server không biết ai thật nên thu hồi hết. Người dùng thật đăng nhập lại.';
  else if (!rotate && s.thief !== null) text = 'Không xoay vòng: token chép được dùng mãi tới khi hết hạn, và server không thấy gì lạ.';
  else if (rotate && !detect && !s.ok) text = 'Token cũ bị từ chối, nhưng bên dùng trước vẫn giữ token mới. Nếu đó là kẻ gian, họ ở lại.';
  else if (lastLine) text = lastLine.text;
  return (
    <>
      <Row gap={16}>
        <Toggle label="Xoay vòng refresh token" value={rotate} onChange={(v) => { setRotate(v); reset(); }} />
        <Toggle label="Phát hiện dùng lại" value={detect} onChange={(v) => { setDetect(v); reset(); }} />
      </Row>
      <Row style={{ alignItems: 'stretch' }}>
        <Node title="App giữ" status={s.revoked ? `R${s.app} (đã thu hồi)` : `R${s.app}`} tone={s.revoked ? 'red' : 'ink'} />
        <Node title="Kẻ gian giữ" status={s.thief === null ? 'chưa có gì' : `R${s.thief}${s.revoked ? ' (đã thu hồi)' : ''}`} tone={s.thief === null || s.revoked ? 'muted' : 'red'} />
        <Node title="Server coi là mới nhất" status={s.revoked ? 'không còn token nào' : `R${s.current}`} />
      </Row>
      <Row>
        <Btn small kind="primary" label="App làm mới token" onPress={() => setS(refresh(s, 'app', o))} />
        <Btn small label="Kẻ gian chép token" onPress={() => setS(steal(s))} />
        <Btn small label="Kẻ gian làm mới token" disabled={s.thief === null} onPress={() => setS(refresh(s, 'thief', o))} />
        <Btn small kind="quiet" label="Làm lại" onPress={reset} />
      </Row>
      <Timeline items={s.log} empty="Chưa có lần làm mới nào." />
      <Caption tone={s.revoked ? 'court' : 'mark'}>{text}</Caption>
    </>
  );
}

export function OauthFlow({ props }: SimProps) {
  const [mode, setMode] = useState<'code' | 'refresh'>(props?.mode === 'refresh' ? 'refresh' : 'code');
  return (
    <Panel>
      <Segmented label="Phần mô phỏng" value={mode} onChange={setMode} options={[{ value: 'code', label: 'Code flow và PKCE' }, { value: 'refresh', label: 'Xoay vòng refresh token' }]} />
      <Txt v="small" tone="muted">Mô hình rút gọn: bỏ scope, nonce và ID token; token và code chỉ là ký hiệu.</Txt>
      {mode === 'code' ? <CodeFlow /> : <Rotation />}
    </Panel>
  );
}
