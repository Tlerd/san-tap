import React, { useState } from 'react';
import { View } from 'react-native';
import { Btn, Caption, Panel, Row, Segmented, Toggle, Txt } from '../../ui';
import { FILE, USERS, bit, check, octal, symbolic, type Action, type UserId } from './permission-bits.logic.ts';

const CLASSES = [
  { id: 'owner', label: 'Owner (lan)' },
  { id: 'group', label: 'Group (dev)' },
  { id: 'others', label: 'Others' },
] as const;
const ACTIONS = { r: 'đọc', w: 'ghi', x: 'chạy' } as const;
const DIR_ACTIONS = { r: 'liệt kê tên', w: 'tạo và xóa file bên trong', x: 'đi vào (cd)' } as const;

export function PermissionBits() {
  const [mode, setMode] = useState(0o640);
  const [user, setUser] = useState<UserId>('minh');
  const [action, setAction] = useState<Action>('w');
  const [dir, setDir] = useState(false);
  const result = check(mode, user, action, dir);
  const verb = (dir ? DIR_ACTIONS : ACTIONS)[action];
  const name = dir ? 'thư mục data' : 'file report.txt';

  let why: string;
  if (result.cls === 'root')
    why = result.ok ? 'root được bỏ qua các bit quyền.' : 'root cũng không chạy được file thường khi không có bit x nào.';
  else {
    const reason = result.cls === 'owner' ? `${user} là chủ, nên chỉ xét 3 bit owner` : result.cls === 'group' ? `${user} không phải chủ nhưng thuộc nhóm ${FILE.group}, nên chỉ xét 3 bit group` : `${user} không phải chủ và không thuộc nhóm ${FILE.group}, nên chỉ xét 3 bit others`;
    const better = !result.ok && result.cls !== 'others' && (mode & bit('others', action)) !== 0;
    why = `${reason}. Bit ${action} ở đó đang ${result.ok ? 'bật' : 'tắt'}.${better ? ' Others có quyền này cũng vô ích: hệ thống không xét tiếp lớp sau.' : ''}`;
  }

  return (
    <Panel>
      <Txt v="small" strong>{`${name}, chủ ${FILE.owner}, nhóm ${FILE.group}. Bấm một ô để bật tắt.`}</Txt>
      <View style={{ gap: 6 }}>
        {CLASSES.map((c) => {
          const decides = result.cls === c.id;
          return (
            <Row key={c.id} gap={4}>
              <Txt v="small" strong={decides} style={{ width: 104 }}>{`${decides ? '▶ ' : ''}${c.label}`}</Txt>
              {(['r', 'w', 'x'] as const).map((a) => {
                const on = (mode & bit(c.id, a)) !== 0;
                return <Btn key={a} small kind={on ? 'primary' : 'outline'} label={on ? a : '-'} a11y={`${c.label}, ${ACTIONS[a]}: ${on ? 'bật' : 'tắt'}`} style={{ minWidth: 40 }} onPress={() => setMode((m) => m ^ bit(c.id, a))} />;
              })}
              <Txt v="mono">{octal(mode)[CLASSES.indexOf(c)]}</Txt>
            </Row>
          );
        })}
      </View>
      <Txt v="mono">{`chmod ${octal(mode)}   ${dir ? 'd' : '-'}${symbolic(mode)}`}</Txt>
      <Row>
        <Btn small label="640" onPress={() => setMode(0o640)} />
        <Btn small label="755" onPress={() => setMode(0o755)} />
        <Btn small label="044" onPress={() => setMode(0o044)} />
        <Btn small label="600" onPress={() => setMode(0o600)} />
      </Row>
      <Toggle label="Đây là thư mục" value={dir} onChange={setDir} />
      <Txt v="small" strong>Ai đang làm?</Txt>
      <Segmented label="Người dùng" value={user} onChange={setUser} options={USERS.map((u) => ({ value: u.id, label: u.label }))} />
      <Txt v="small" strong>Muốn làm gì?</Txt>
      <Segmented label="Hành động" value={action} onChange={setAction} options={(['r', 'w', 'x'] as const).map((a) => ({ value: a, label: `${a}: ${(dir ? DIR_ACTIONS : ACTIONS)[a]}` }))} />
      <Caption tone={result.ok ? 'court' : 'red'}>{`${result.ok ? '✓ Được phép' : '✗ Permission denied'}: ${user} muốn ${verb}. ${why}`}</Caption>
      <Txt v="small" tone="muted">Đơn giản hóa: bỏ qua ACL, setuid, sticky bit và quyền của các thư mục cha (muốn mở file cần x trên mọi thư mục trên đường đi).</Txt>
    </Panel>
  );
}
