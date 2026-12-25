import React, { useState } from 'react';
import { Btn, Caption, Meter, Panel, Row, Segmented, Txt } from '../../ui';
import { Node, Stat, Stats } from '../b/kit';
import { ACTIONS, OBJECTS, USERS, check, coverage } from './access-matrix.logic.ts';

export function AccessMatrix() {
  const [user, setUser] = useState('an');
  const [object, setObject] = useState('b2');
  const [action, setAction] = useState('view');
  const [tested, setTested] = useState<string[]>([]);
  const u = USERS.find((x) => x.id === user)!;
  const o = OBJECTS.find((x) => x.id === object)!;
  const a = ACTIONS.find((x) => x.id === action)!;
  const v = check(user, object, action);
  const cov = coverage(tested);
  const key = `${user}|${object}|${action}`;

  const why = !v.rbac
    ? `Vai ${u.role} không có quyền ${a.name.toLowerCase()}. Cả ba cách đều từ chối.`
    : !v.owner
      ? `Chỉ xét vai thì cho qua: đây là lỗ IDOR (đổi mã đơn là chạm được dữ liệu người khác). ${o.name} không thuộc ${u.name}.`
      : !v.abac
        ? `${o.name} đã chơi xong. Vai đúng, chủ đúng, nhưng thuộc tính của đơn cấm ${a.name.toLowerCase()}.`
        : `${u.name} được ${a.name.toLowerCase()} ${o.name}: đúng vai, đúng quan hệ, đơn còn ở trạng thái cho phép.`;

  return (
    <Panel>
      <Txt v="small" strong>Người dùng</Txt>
      <Segmented label="Người dùng" value={user} onChange={setUser} options={USERS.map((x) => ({ value: x.id, label: `${x.name}: ${x.role}${x.venue ? ` sân ${x.venue}` : ''}` }))} />
      <Txt v="small" strong>Đơn đặt sân</Txt>
      <Segmented label="Đơn đặt sân" value={object} onChange={setObject} options={OBJECTS.map((x) => ({ value: x.id, label: `${x.name}: ${x.customer === 'an' ? 'của An' : 'của Hà'}, sân ${x.venue}${x.played ? ', đã chơi' : ''}` }))} />
      <Txt v="small" strong>Hành động</Txt>
      <Segmented label="Hành động" value={action} onChange={setAction} options={ACTIONS.map((x) => ({ value: x.id, label: x.name }))} />
      <Row style={{ alignItems: 'stretch' }}>
        {([['Chỉ xét vai (RBAC)', v.rbac], ['Vai và chủ sở hữu', v.owner], ['Luật theo thuộc tính (ABAC)', v.abac]] as const).map(([title, ok]) => (
          <Node key={title} title={title} tone={ok !== v.abac ? 'red' : ok ? 'court' : 'muted'} status={`${ok ? 'cho phép' : 'từ chối'}${ok !== v.abac ? ': sai so với luật muốn có' : ''}`} />
        ))}
      </Row>
      <Caption tone={v.rbac && !v.owner ? 'red' : 'mark'}>{why}</Caption>
      <Txt v="small" strong>{`Bộ test ma trận: ${cov.done}/${cov.total} ô, trong đó ${cov.denied} ô phải từ chối`}</Txt>
      <Row wrap={false}>
        <Meter label="Độ phủ bộ test" value={cov.done / cov.total} />
      </Row>
      <Row>
        <Btn small kind="primary" label="Thêm ô này vào test" disabled={tested.includes(key)} onPress={() => setTested([...tested, key])} />
        <Btn small label="Thêm mọi ô của người này" onPress={() => setTested([...new Set([...tested, ...OBJECTS.flatMap((x) => ACTIONS.map((y) => `${user}|${x.id}|${y.id}`))])])} />
        <Btn small kind="quiet" label="Xóa bộ test" onPress={() => setTested([])} />
      </Row>
      <Stats>
        <Stat label="Code chỉ xét vai" value={cov.catchesRbac ? 'test bắt được' : 'lọt qua test'} tone={cov.catchesRbac ? 'court' : 'red'} />
        <Stat label="Code quên thuộc tính đơn" value={cov.catchesOwner ? 'test bắt được' : 'lọt qua test'} tone={cov.catchesOwner ? 'court' : 'red'} />
      </Stats>
      <Txt v="small" tone="muted">Ví dụ rút gọn: từ chối mặc định, admin được mọi đơn, không xét tenant hay từng trường dữ liệu.</Txt>
    </Panel>
  );
}
