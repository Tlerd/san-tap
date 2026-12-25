import React, { useState } from 'react';
import { Caption, Panel, Row, Segmented, Toggle, Txt } from '../../ui';
import { Node } from '../b/kit';
import { API, PAGES, evaluate, type Req } from './cors-check.logic.ts';

const START: Req = { page: 'site', method: 'POST', header: 'json', credentials: true, allowOrigin: 'star', allowCredentials: false, allowMethod: false, allowHeader: true, sameSite: 'lax' };

export function CorsCheck() {
  const [r, setR] = useState<Req>(START);
  const set = <K extends keyof Req>(k: K) => (v: Req[K]) => setR((x) => ({ ...x, [k]: v }));
  const out = evaluate(r);
  return (
    <Panel>
      <Txt v="small" strong>{`Trang đang chạy (API là ${API})`}</Txt>
      <Segmented label="Origin của trang" value={r.page} onChange={set('page')} options={(Object.keys(PAGES) as Req['page'][]).map((k) => ({ value: k, label: PAGES[k] }))} />
      <Txt v="small" strong>Method</Txt>
      <Segmented label="Method" value={r.method} onChange={set('method')} options={(['GET', 'POST', 'PUT', 'DELETE'] as const).map((m) => ({ value: m, label: m }))} />
      <Txt v="small" strong>Header tự thêm</Txt>
      <Segmented label="Header tự thêm" value={r.header} onChange={set('header')} options={[{ value: 'none', label: 'Không' }, { value: 'form', label: 'Content-Type: form' }, { value: 'json', label: 'Content-Type: application/json' }, { value: 'auth', label: 'Authorization' }]} />
      <Toggle label="credentials: 'include'" value={r.credentials} onChange={set('credentials')} />
      <Txt v="small" strong>Cookie phiên: SameSite</Txt>
      <Segmented label="SameSite của cookie" value={r.sameSite} onChange={set('sameSite')} options={[{ value: 'strict', label: 'Strict' }, { value: 'lax', label: 'Lax' }, { value: 'none', label: 'None; Secure' }]} />
      <Txt v="small" strong>Server trả về: Access-Control-Allow-Origin</Txt>
      <Segmented label="Allow-Origin" value={r.allowOrigin} onChange={set('allowOrigin')} options={[{ value: 'none', label: 'Không trả' }, { value: 'star', label: '*' }, { value: 'app', label: PAGES.site }]} />
      <Toggle label="Allow-Credentials: true" value={r.allowCredentials} onChange={set('allowCredentials')} />
      <Toggle label="Allow-Methods có method đang dùng" value={r.allowMethod} onChange={set('allowMethod')} />
      <Toggle label="Allow-Headers có header đang dùng" value={r.allowHeader} onChange={set('allowHeader')} />
      <Row style={{ alignItems: 'stretch' }}>
        <Node title="Preflight" status={out.preflight ? 'có, gửi OPTIONS trước' : 'không'} tone={out.preflight ? 'ink' : 'muted'} />
        <Node title="Request tới server" status={out.sent ? 'đã gửi' : 'không gửi'} tone={out.sent ? 'ink' : 'muted'} />
        <Node title="Script đọc trả lời" status={out.readable ? 'đọc được' : 'bị chặn'} tone={out.readable ? 'court' : 'red'} />
        <Node title="Cookie" status={out.cookie ? 'được gửi kèm' : 'không gửi'} tone={out.cookie ? 'mark' : 'muted'} />
      </Row>
      <Caption tone={out.readable ? 'court' : 'mark'}>{out.why}</Caption>
      <Txt v="small" tone="muted">Rút gọn: bỏ qua cache preflight, chuyển hướng và việc trình duyệt chặn cookie bên thứ ba. "Cùng site" là cùng scheme và cùng tên miền đăng ký.</Txt>
    </Panel>
  );
}
