import React from 'react';
import { Btn, Row, Segmented, Toggle } from '../ui';
import { V, type FlowHandle, type Paint } from './engine';
import {
  CONTEXT_SLOTS,
  TASKS,
  callBlocks,
  callOutcome,
  codeBlocks,
  codeStep,
  holeLeft,
  modelCalls,
  passes,
  score,
  sentTokens,
  settledCode,
  settledTools,
  startTools,
  stepCode,
  stepTools,
  stopReason,
  waiting,
  type Block,
  type Call,
  type Code,
  type Eval,
  type LlmMode,
  type Tools,
} from './logic/llm-agent';
import { partsKit, repaint, wire } from './logic/scene-parts';
import { defineScene } from './types';

type S = { mode: LlmMode; flows: boolean; call: Call; tools: Tools; ev: Eval; code: Code };

const MODES: { value: LlmMode; label: string }[] = [
  { value: 'call', label: 'Gọi model' },
  { value: 'tools', label: 'Công cụ' },
  { value: 'eval', label: 'Đánh giá' },
  { value: 'code', label: 'Viết code' },
];
const PAINT: Record<Block, Paint> = { system: 'ink', tools: 'violet', user: 'court', model: 'mark', result: 'base3' };
const SHOWN: Record<LlmMode, string[]> = {
  call: ['user', 'app', 'model', 'context'],
  tools: ['user', 'app', 'model', 'context', 'gate', 'mcp', 'data'],
  eval: ['app', 'model', 'eval'],
  code: ['user', 'app', 'model', 'context', 'gate', 'mcp', 'data'],
};
const nf = (n: number) => n.toLocaleString('vi-VN');

const TOOL_TEXT: Record<Tools['stage'], string> = {
  idle: 'Khách sẽ nhắn: "Sân bị ngập, hoàn tiền đơn 12". Bấm "Một nhịp".',
  ask: 'Code gửi câu hỏi cùng danh sách công cụ cho model.',
  view: 'Model xin gọi xem_don(12). Nó chỉ xin, code của bạn mới là bên chạy.',
  viewed: 'Code đọc đơn từ database rồi trả kết quả cho model.',
  want: 'Model xin gọi hoan_tien(12).',
  approve: 'Cổng duyệt giữ lại lệnh tiền. Màn duyệt hiện đúng tham số do code dựng.',
  run: 'Công cụ hoan_tien chạy và gửi lệnh cho cổng thanh toán.',
  timeout: 'Cổng trả lời quá chậm. Vòng lặp báo lỗi cho model, dù tiền đã đi.',
  again: 'Model làm đúng điều một người sẽ làm: gọi lại hoan_tien(12).',
  done: '',
};
const CODE_TEXT: Record<ReturnType<typeof codeStep>, string> = {
  idle: 'Đề bài: thêm trang đơn hàng có đăng nhập. Bấm "Một nhịp".',
  rules: 'Mỗi phiên mở đầu bằng file ngữ cảnh (CLAUDE.md hoặc AGENTS.md) và đề của bạn.',
  read: 'Agent đọc nhiều file để hiểu dự án.',
  edit: 'Agent sửa code. Lệnh sửa file đi qua công cụ, bạn có thể bắt duyệt.',
  test: 'Agent chạy test.',
  fix: 'Agent đọc kết quả test và sửa tiếp.',
  report: '',
};

export const scene = defineScene<S>({
  model: 'llm-agent',
  init: (p) => ({
    mode: MODES.some((m) => m.value === p.mode) ? (p.mode as LlmMode) : 'call',
    flows: true,
    call: { turns: 0, short: true, check: false },
    tools: startTools(),
    ev: { fresh: true, byResult: false, ran: 0 },
    code: { at: 0, sub: false, denyTest: false },
  }),
  viewKey: (s) => s.mode,
  reveal: (s, id) => (SHOWN[s.mode].includes(id) ? s : { ...s, mode: id === 'eval' ? 'eval' : 'tools' }),
  sim: {
    step: (s) =>
      s.mode === 'tools' ? { ...s, tools: stepTools(s.tools) } : s.mode === 'eval' ? { ...s, ev: { ...s.ev, ran: Math.min(TASKS, s.ev.ran + 1) } } : s.mode === 'code' ? { ...s, code: stepCode(s.code) } : s,
    ms: 900,
    settled: (s) => (s.mode === 'tools' ? settledTools(s.tools) : s.mode === 'eval' ? s.ev.ran >= TASKS : s.mode === 'code' ? settledCode(s.code) : true),
    shown: (s) => s.mode !== 'call',
  },
  build(e) {
    e.sheet(13.6, 9.6, { x: -0.1, y: -0.1 });
    const kit = partsKit(e, {
      user: { at: [-5.6, 2.1, -0.3], label: 'Khách' },
      app: { at: [-2.7, 2.1, -0.3], label: 'Code của bạn' },
      model: { at: [-2.7, 1.7, -3.3], label: 'Model' },
      context: { at: [1.4, 0.9, 2.4], label: 'Context window' },
      gate: { at: [0.1, 1.7, -0.9], label: 'Cổng duyệt' },
      mcp: { at: [2.5, 2.0, -0.5], label: 'MCP server' },
      data: { at: [5.3, 1.8, -0.3], label: 'Dữ liệu' },
      eval: { at: [2.9, 2.6, -4.0], label: 'Bộ eval' },
    });
    const { must, show } = kit;
    const arm = must('node:arm');
    const tools = [must('node:tool0'), must('node:tool1')];
    const toolZ = tools.map((t) => t.position.z);
    const lamps = Array.from({ length: TASKS }, (_, i) => must(`node:lamp${i}`));
    const slots = Array.from({ length: CONTEXT_SLOTS }, (_, i) => e.box(0.4, 0.42, 0.72, 'ink', { x: -5.68 + 0.51 * i + 0.255, y: 0.1, z: 2.4, r: 0.07 }));

    const flow = (ch: string, color: Paint): FlowHandle => e.flow(e.flows(ch)[0], { color, on: false, width: 0.055, speed: 1.5 });
    const f = {
      ask: flow('ask', 'court'),
      llm: flow('llm', 'mark'),
      back: flow('back', 'mark'),
      tool: flow('tool', 'violet'),
      result: flow('result', 'ink'),
      data: flow('data', 'violet'),
      ctx: flow('ctx', 'court'),
    };
    e.label('note', ' ', V(-0.6, 0.4, 1.0), { prio: 4 });
    e.onFrame = () => {
      kit.syncLabels();
      return false;
    };

    return {
      parts: kit.parts,
      labelAt: kit.labelAt,
      home: () => kit.home(),
      minFocus: 3,
      view: e.narrow ? { az: 10, el: 56 } : { az: 14, el: 44 },
      update(s, first) {
        const dur = first ? 0 : 450;
        const { mode } = s;
        const on = new Set(SHOWN[mode]);
        const t = s.tools;
        const code = mode === 'code';
        const ctx = mode === 'call' ? { blocks: callBlocks(s.call.turns), compacted: false } : code ? codeBlocks(s.code) : mode === 'tools' ? { blocks: t.blocks, compacted: false } : { blocks: [] as Block[], compacted: false };
        const step = codeStep(s.code);
        const outcome = callOutcome(s.call);

        show('user', on.has('user'), code ? 'Bạn' : 'Khách');
        show(
          'app',
          true,
          mode === 'call' && outcome === 'wrong' ? 'Đặt lúc 1 giờ!' : code ? 'Vòng agent' : 'Code của bạn',
          mode === 'call' && outcome === 'wrong' ? 'red' : null,
        );
        show('model', true, mode === 'tools' || code ? `Model: gọi ${modelCalls(code ? ctx : t)} lần` : 'Model');
        show('context', on.has('context'), `Ngữ cảnh: ${ctx.blocks.length}/${CONTEXT_SLOTS} khối`, ctx.compacted ? 'mark' : null);
        show('gate', on.has('gate'), code ? 'Duyệt quyền' : 'Cổng duyệt', mode === 'tools' && waiting(t) ? 'mark' : null);
        show('mcp', on.has('mcp'), code ? 'Đọc, sửa, chạy' : 'MCP server');
        const refunds = t.refunds;
        show('data', on.has('data'), code ? 'Repo' : `Đơn 12: hoàn ${refunds} lần`, !code && refunds > 1 ? 'red' : null);
        show('eval', on.has('eval'), s.ev.ran ? `Đạt ${score(s.ev)}/${s.ev.ran}` : 'Bộ eval');

        slots.forEach((m, i) => {
          const b = ctx.blocks[i];
          m.visible = on.has('context') && !!b;
          if (b) m.material = e.mat(PAINT[b]);
        });
        lamps.forEach((l, i) => repaint(e, l, i < s.ev.ran ? (passes(i, s.ev) ? 'court' : 'red') : null));

        // Cổng mở khi không cần duyệt hoặc đã được duyệt.
        const open = code ? step !== 'edit' : !t.gate || (t.approved && t.stage !== 'idle');
        const from = arm.rotation.x;
        const to = open ? -1.35 : 0;
        e.animate(arm, 'lift', dur, (k) => (arm.rotation.x = from + (to - from) * k));
        const talk = mode !== 'eval';
        const useTools = mode === 'tools' || code;
        const wires: Record<string, boolean> = { 'ask:0': talk, 'ctx:0': talk, 'tool:0': useTools, 'result:0': useTools, 'data:0': useTools };
        for (const [name, v] of Object.entries(wires)) wire(e, name, v);
        const busy0 = mode === 'tools' ? t.stage === 'viewed' || t.stage === 'view' : code && (step === 'read' || step === 'rules');
        const busy1 = mode === 'tools' ? t.stage === 'run' || t.stage === 'timeout' : code && (step === 'edit' || step === 'test' || step === 'fix');
        e.to(tools[0], { z: toolZ[0] + (busy0 ? 0.35 : 0) }, dur);
        e.to(tools[1], { z: toolZ[1] + (busy1 ? 0.35 : 0) }, dur);

        // Dòng tín hiệu chỉ chạy ở chặng đang diễn ra.
        const flows = s.flows;
        const sent = mode === 'call' && s.call.turns > 0;
        f.ask.setOn(flows && (sent || (mode === 'tools' && t.stage === 'ask') || (code && step === 'rules')));
        f.llm.setOn(flows && (sent || (mode === 'tools' && ['ask', 'viewed', 'timeout'].includes(t.stage)) || (code && ['rules', 'read', 'test'].includes(step)) || (mode === 'eval' && s.ev.ran > 0 && s.ev.ran < TASKS)));
        f.back.setOn(flows && (sent || (mode === 'tools' && ['view', 'want', 'again'].includes(t.stage)) || (code && ['edit', 'fix'].includes(step)) || (mode === 'eval' && s.ev.ran > 0 && s.ev.ran < TASKS)));
        f.tool.setOn(flows && (busy0 || busy1));
        f.result.setOn(flows && ((mode === 'tools' && ['viewed', 'timeout'].includes(t.stage)) || (code && (step === 'read' || step === 'test'))));
        f.data.setOn(flows && (busy0 || busy1));
        f.data.setColor(mode === 'tools' && busy1 ? 'red' : 'violet');
        f.ctx.setOn(flows && ((mode === 'tools' && !settledTools(t) && t.stage !== 'idle') || (code && s.code.at > 0 && !settledCode(s.code)) || sent));

        const note = ctx.compacted ? 'đã tóm tắt phần cũ' : mode === 'call' && s.call.turns ? `stop_reason: ${stopReason(s.call)}` : '';
        if (note) e.label('note', note, V(-0.6, 0.4, 1.0), { tone: ctx.compacted || s.call.short ? 'mark' : 'court' });
        e.labelState('note', { on: !!note });
        e.invalidate();
      },
    };
  },
  status: (s) => {
    if (s.mode === 'call') {
      const o = callOutcome(s.call);
      return {
        text: {
          idle: 'Khách nhắn đặt sân 2 lúc 19 giờ tối mai. Bấm "Gửi một lượt".',
          ok: 'Model dừng vì nói xong (end_turn). Vẫn phải parse chặt và kiểm sân, giờ, ngày rồi mới đặt.',
          rejected: 'HTTP 200 nhưng stop_reason là max_tokens: JSON bị cắt, code không dùng nó.',
          wrong: 'JSON bị cắt còn "hour": 1. Code vá thêm dấu } và đặt lúc 1 giờ sáng.',
        }[o],
        tone: o === 'wrong' ? 'red' : 'court',
        counters: [
          { label: 'Lượt', value: `${s.call.turns}/3` },
          { label: 'Token vào cộng dồn', value: nf(sentTokens(s.call.turns)) },
        ],
      };
    }
    if (s.mode === 'tools') {
      const t = s.tools;
      const done = t.refunds > 1 ? 'Đơn 12 bị hoàn tiền hai lần. Lời dặn trong prompt không ngăn được, code công cụ phải chặn.' : t.tries > 1 ? 'Lần gọi lại được công cụ nhận ra là đã chạy, nên chỉ hoàn một lần.' : 'Xong: hoàn đúng một lần.';
      return {
        text: t.stage === 'done' ? done : waiting(t) ? `${TOOL_TEXT.approve} Bấm "Duyệt".` : TOOL_TEXT[t.stage],
        tone: t.refunds > 1 ? 'red' : 'court',
        counters: [
          { label: 'Lần gọi model', value: `${modelCalls(t)}` },
          { label: 'Lần hoàn tiền', value: `${t.refunds}`, tone: t.refunds > 1 ? 'red' : undefined },
        ],
      };
    }
    if (s.mode === 'eval') {
      const ev = s.ev;
      const text =
        ev.ran < TASKS
          ? `Prompt ${ev.fresh ? 'mới có câu "Trả lời thật ngắn"' : 'cũ'}. Bấm "Chạy" để chấm ${TASKS} tình huống.`
          : !ev.byResult
            ? 'Chấm câu chữ: đạt hết, vì câu nào cũng gọn. Lỗi đặt sân không hỏi lại vẫn lọt.'
            : ev.fresh
              ? 'Chấm kết quả: hai task từng đạt nay hỏng (đặt luôn, không hỏi giờ). Đừng đưa bản này lên.'
              : 'Bản cũ: 9/10, task còn trượt là việc đang muốn làm được. Đây là mốc để so bản mới.';
      return {
        text,
        tone: ev.ran >= TASKS && ev.byResult && ev.fresh ? 'red' : 'court',
        counters: [{ label: 'Đạt', value: `${score(ev)}/${ev.ran}` }],
      };
    }
    const c = s.code;
    const { blocks, compacted } = codeBlocks(c);
    const done = holeLeft(c)
      ? 'Agent báo "đã xong, test xanh". Nhưng khách đổi số đơn trên địa chỉ vẫn xem được đơn người khác.'
      : 'Đề có ca phải bị từ chối, test đỏ lần đầu, agent vá rồi mới xanh. Người khác nhận 404.';
    return {
      text: `${settledCode(c) ? done : CODE_TEXT[codeStep(c)]}${compacted ? ' Cửa sổ gần đầy nên phần cũ bị tóm tắt, chi tiết có thể rơi mất.' : ''}`,
      tone: settledCode(c) && holeLeft(c) ? 'red' : compacted ? 'mark' : 'court',
      counters: [{ label: 'Khối trong ngữ cảnh', value: `${blocks.length}/${CONTEXT_SLOTS}` }],
    };
  },
  Actions: ({ s, set }) => {
    const call = (p: Partial<Call>) => set((v) => ({ ...v, call: { ...v.call, ...p } }));
    const tools = (p: Partial<Tools>) => set((v) => ({ ...v, tools: { ...v.tools, ...p } }));
    const restart = (p: Partial<Tools>) => set((v) => ({ ...v, tools: startTools({ gate: v.tools.gate, idem: v.tools.idem, slow: v.tools.slow, ...p }) }));
    const ev = (p: Partial<Eval>) => set((v) => ({ ...v, ev: { ...v.ev, ran: 0, ...p } }));
    const code = (p: Partial<Code>) => set((v) => ({ ...v, code: { ...v.code, at: 0, ...p } }));
    return (
      <>
        <Segmented<LlmMode> label="Chuyện cần xem" value={s.mode} onChange={(mode) => set((v) => ({ ...v, mode }))} options={MODES} />
        {s.mode === 'call' ? (
          <>
            <Toggle label="max_tokens quá nhỏ, câu trả lời bị cắt" value={s.call.short} onChange={(short) => call({ short, turns: 0 })} />
            <Toggle label="Kiểm stop_reason trước khi dùng" value={s.call.check} onChange={(check) => call({ check })} />
            <Row>
              <Btn small kind="primary" label="Gửi một lượt" disabled={s.call.turns >= 3} onPress={() => set((v) => ({ ...v, call: { ...v.call, turns: v.call.turns + 1 } }))} />
              <Btn small kind="quiet" label="Làm lại" onPress={() => call({ turns: 0 })} />
            </Row>
          </>
        ) : null}
        {s.mode === 'tools' ? (
          <>
            <Toggle label="Người duyệt trước khi hoàn tiền" value={s.tools.gate} onChange={(gate) => restart({ gate })} />
            <Toggle label="Công cụ idempotent (khóa refund:đơn-12)" value={s.tools.idem} onChange={(idem) => restart({ idem })} />
            <Toggle label="Cổng thanh toán trả lời quá chậm" value={s.tools.slow} onChange={(slow) => restart({ slow })} />
            {waiting(s.tools) ? (
              <Row>
                <Btn small kind="primary" label="Duyệt hoàn đơn 12" onPress={() => tools({ approved: true })} />
              </Row>
            ) : null}
          </>
        ) : null}
        {s.mode === 'eval' ? (
          <>
            <Toggle label='Dùng prompt mới ("Trả lời thật ngắn")' value={s.ev.fresh} onChange={(fresh) => ev({ fresh })} />
            <Toggle label="Chấm kết quả trong hệ thống, không chỉ câu chữ" value={s.ev.byResult} onChange={(byResult) => ev({ byResult })} />
          </>
        ) : null}
        {s.mode === 'code' ? (
          <>
            <Toggle label="Giao việc đọc file cho subagent" value={s.code.sub} onChange={(sub) => code({ sub })} />
            <Toggle label="Đề có ca phải bị từ chối, kèm test" value={s.code.denyTest} onChange={(denyTest) => code({ denyTest })} />
          </>
        ) : null}
        <Toggle label="Hiện dòng tín hiệu" value={s.flows} onChange={(flows) => set((v) => ({ ...v, flows }))} />
      </>
    );
  },
});
