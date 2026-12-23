import React, { useState } from 'react';
import { View } from 'react-native';
import { Caption, Panel, Toggle, Txt } from '../../ui';
import { useTheme } from '../../theme';
import { Transport, useRun } from './kit';
import { boxes, controllerKnows, hops, tests } from './mvc-flow.logic';

export default function MvcFlow() {
  const { c } = useTheme();
  const [fat, setFat] = useState(false);
  const [api, setApi] = useState(false);
  const input = { fat, api };
  const all = hops(input);
  const run = useRun(all.length, `${fat}${api}`, 1600);
  const h = all[run.i];
  return (
    <View style={{ gap: 12 }}>
      <Toggle label="Fat controller (controller ôm hết)" value={fat} onChange={setFat} />
      <Toggle label="JSON API + màn hình React Native" value={api} onChange={setApi} />
      <Transport run={run} />
      <Caption tone={fat && h.at === 'Controller' ? 'red' : 'mark'}>
        {`Bước ${run.i + 1}: ${h.at}. ${h.does}.`}
      </Caption>
      <Panel style={{ gap: 4 }}>
        {boxes(input).map((b) => {
          const on = b === h.at;
          return (
            <View key={b} style={{ borderWidth: on ? 2.5 : 1, borderColor: on ? c.ink : c.line, backgroundColor: on ? c.inkSoft : 'transparent', borderRadius: 4, padding: 8 }}>
              <Txt v="small" strong={on}>
                {on ? '▶ ' : ''}
                {b}
                {fat && b === 'Controller' ? ' (đang phình to)' : ''}
              </Txt>
              {on && (
                <Txt v="mono" style={{ fontSize: 12 }}>
                  {h.data}
                </Txt>
              )}
            </View>
          );
        })}
      </Panel>
      <Panel tone={fat ? 'red' : 'court'}>
        <Txt strong>Controller phải biết</Txt>
        {controllerKnows(input).map((k) => (
          <Txt key={k} v="small">
            • {k}
          </Txt>
        ))}
        <Txt strong>Muốn test, cần gì</Txt>
        {tests(input).map((t) => (
          <Txt key={t.name} v="small">
            {t.hard ? '✗ Khó' : '✓ Được'}: {t.name} (cần {t.needs.join(' + ')})
          </Txt>
        ))}
      </Panel>
    </View>
  );
}
