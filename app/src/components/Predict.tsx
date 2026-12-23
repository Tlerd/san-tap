import React, { useState } from 'react';
import type { BlockOf } from '@/lib/types';
import { Btn, Inline, Panel, Segmented, Txt } from '@/ui';
import { Choices } from './Choices';

type Sure = 'doan' | 'hoi' | 'rat';
type State = { pick: number | null; sure: Sure | null; shown: boolean };
const START: State = { pick: null, sure: null, shown: false };
/** Nhớ lần đoán trong phiên này để quay lại phần Đoán không mất câu trả lời. */
const memory = new Map<string, State>();

const VERDICT: Record<'right' | 'wrong', Record<Sure, string>> = {
  right: {
    doan: 'Bạn đoán trúng. Hãy đọc lý do, để lần sau bạn biết chứ không cần đoán.',
    hoi: 'Đúng rồi. Hãy đọc lý do để chắc hơn.',
    rat: 'Đúng, và bạn biết mình đúng. Hãy so lý do của bạn với lý do dưới đây.',
  },
  wrong: {
    doan: 'Chưa đúng, và bạn đã biết mình đang đoán. Lý do ở ngay dưới đây.',
    hoi: 'Chưa đúng. Hãy tìm xem suy nghĩ của bạn lệch ở bước nào.',
    rat: 'Bạn rất chắc, và chưa đúng. Đây là loại lỗi bạn sẽ nhớ lâu nhất, nên hãy đọc kỹ lý do.',
  },
};

export function Predict({ block, memoryKey }: { block: BlockOf<'predict'>; memoryKey: string }) {
  const [s, setS] = useState<State>(() => memory.get(memoryKey) ?? START);
  const set = (p: Partial<State>) => {
    const next = { ...s, ...p };
    memory.set(memoryKey, next);
    setS(next);
  };
  const right = s.pick !== null && block.options[s.pick]?.correct;
  const missing = s.pick === null ? 'Chọn một phương án trước.' : s.sure === null ? 'Cho biết bạn chắc tới đâu rồi hãy chốt.' : '';
  return (
    <Panel style={{ padding: 20, gap: 16 }}>
      <Txt v="h3">
        <Inline text={block.q} />
      </Txt>
      <Choices label="Phương án" options={block.options} selected={new Set(s.pick === null ? [] : [s.pick])} revealed={s.shown} onToggle={(pick) => set({ pick })} />
      {s.shown ? (
        <Panel tone={right ? 'court' : 'red'}>
          <Txt strong live>
            {VERDICT[right ? 'right' : 'wrong'][s.sure ?? 'doan']}
          </Txt>
          <Txt>
            <Inline text={block.why} />
          </Txt>
          <Btn small kind="quiet" label="Đoán lại từ đầu" onPress={() => set(START)} style={{ alignSelf: 'flex-start', marginLeft: -12 }} />
        </Panel>
      ) : (
        <>
          <Txt v="small" tone="muted" style={{ marginBottom: -8 }}>
            Bạn chắc tới đâu?
          </Txt>
          <Segmented<Sure>
            label="Bạn chắc tới đâu?"
            value={s.sure as Sure}
            onChange={(sure) => set({ sure })}
            options={[
              { value: 'doan', label: 'Đoán mò' },
              { value: 'hoi', label: 'Hơi chắc' },
              { value: 'rat', label: 'Rất chắc' },
            ]}
          />
          <Btn label="Chốt và xem đáp án" kind="primary" disabled={!!missing} onPress={() => set({ shown: true })} style={{ alignSelf: 'flex-start' }} />
          {missing ? (
            <Txt v="small" tone="muted" style={{ marginTop: -8 }}>
              {missing}
            </Txt>
          ) : null}
        </>
      )}
    </Panel>
  );
}
