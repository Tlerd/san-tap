/** Trạng thái và luật của cảnh `llm-agent`. Model trong cảnh chạy theo kịch bản. */

export type LlmMode = 'call' | 'tools' | 'eval' | 'code';
export type Block = 'system' | 'tools' | 'user' | 'model' | 'result';

// ---------- một lời gọi ----------
export type Call = { turns: number; short: boolean; check: boolean };
export const TURN_TOKENS = [840, 1200, 1360]; // khớp sim llm-agent-loop

export const stopReason = (c: Call) => (c.short ? 'max_tokens' : 'end_turn');
export type CallOutcome = 'idle' | 'ok' | 'rejected' | 'wrong';
export function callOutcome(c: Call): CallOutcome {
  if (c.turns === 0) return 'idle';
  if (!c.short) return 'ok';
  return c.check ? 'rejected' : 'wrong';
}
export const sentTokens = (turns: number) => TURN_TOKENS.slice(0, turns).reduce((a, b) => a + b, 0);
export function callBlocks(turns: number): Block[] {
  const out: Block[] = ['system', 'system', 'tools'];
  for (let i = 0; i < turns; i++) out.push('user', 'model');
  return out;
}

// ---------- vòng công cụ ----------
export type Stage = 'idle' | 'ask' | 'view' | 'viewed' | 'want' | 'approve' | 'run' | 'timeout' | 'again' | 'done';
export type Tools = { stage: Stage; gate: boolean; approved: boolean; idem: boolean; slow: boolean; refunds: number; tries: number; blocks: Block[] };

export const startTools = (o: Partial<Tools> = {}): Tools => ({ stage: 'idle', gate: true, approved: false, idem: false, slow: true, refunds: 0, tries: 0, blocks: ['system', 'tools'], ...o });

export const waiting = (t: Tools) => t.stage === 'approve' && !t.approved;
export const settledTools = (t: Tools) => t.stage === 'done' || waiting(t);

function run(t: Tools): Tools {
  const tries = t.tries + 1;
  // Công cụ idempotent nhận ra lệnh đã chạy và không chạy lại.
  const refunds = t.idem && t.refunds > 0 ? t.refunds : t.refunds + 1;
  return { ...t, stage: 'run', tries, refunds };
}

export function stepTools(t: Tools): Tools {
  const add = (...b: Block[]) => [...t.blocks, ...b];
  switch (t.stage) {
    case 'idle':
      return { ...t, stage: 'ask', blocks: add('user') };
    case 'ask':
      return { ...t, stage: 'view', blocks: add('model') };
    case 'view':
      return { ...t, stage: 'viewed', blocks: add('result') };
    case 'viewed':
      return { ...t, stage: 'want', blocks: add('model') };
    case 'want':
      return t.gate ? { ...t, stage: 'approve' } : run(t);
    case 'approve':
      return t.approved ? run(t) : t;
    case 'run':
      // Lần đầu cổng trả quá chậm: vòng lặp báo lỗi cho model dù tiền đã đi.
      return t.slow && t.tries === 1 ? { ...t, stage: 'timeout', blocks: add('result') } : { ...t, stage: 'done', blocks: add('result', 'model') };
    case 'timeout':
      return { ...t, stage: 'again', blocks: add('model') };
    case 'again':
      return run(t);
    default:
      return t;
  }
}

/** Số lần đã gọi model: mỗi khối của model là một lần. */
export const modelCalls = (t: { blocks: Block[] }) => t.blocks.filter((b) => b === 'model').length;

// ---------- eval ----------
export type Eval = { fresh: boolean; byResult: boolean; ran: number };
export const TASKS = 10;
/** Hai task mà câu dặn "Trả lời thật ngắn" làm hỏng: đặt luôn, không hỏi lại giờ. */
export const BROKEN_BY_NEW = [2, 6];
/** Task năng lực: bản cũ cũng chưa làm được. */
export const NOT_YET = [9];

export function passes(i: number, e: Pick<Eval, 'fresh' | 'byResult'>): boolean {
  // Chấm câu chữ thì câu trả lời gọn gàng nào cũng đạt, kể cả khi đơn đã đặt sai.
  if (!e.byResult) return true;
  if (NOT_YET.includes(i)) return false;
  return !(e.fresh && BROKEN_BY_NEW.includes(i));
}
export function score(e: Eval): number {
  let n = 0;
  for (let i = 0; i < e.ran; i++) if (passes(i, e)) n++;
  return n;
}

// ---------- coding agent ----------
export type Code = { at: number; sub: boolean; denyTest: boolean };
export const CONTEXT_SLOTS = 16;
export const CODE_STEPS = ['idle', 'rules', 'read', 'edit', 'test', 'fix', 'report'] as const;
export type CodeStep = (typeof CODE_STEPS)[number];
export const codeStep = (c: Code): CodeStep => CODE_STEPS[Math.min(c.at, CODE_STEPS.length - 1)];
export const settledCode = (c: Code) => c.at >= CODE_STEPS.length - 1;
export const stepCode = (c: Code): Code => (settledCode(c) ? c : { ...c, at: c.at + 1 });

export function codeBlocks(c: Code): { blocks: Block[]; compacted: boolean } {
  const out: Block[] = ['system', 'tools'];
  if (c.at >= 1) out.push('system', 'user');
  // Subagent đọc file trong cửa sổ riêng, chỉ trả về bản tóm tắt.
  if (c.at >= 2) out.push(...Array<Block>(c.sub ? 1 : 8).fill('result'));
  if (c.at >= 3) out.push('model', 'model');
  if (c.at >= 4) out.push('result', 'result');
  if (c.at >= 5) out.push('model', 'result');
  if (c.at >= 6) out.push('model');
  if (out.length <= CONTEXT_SLOTS) return { blocks: out, compacted: false };
  // Gần đầy thì tóm tắt phần cũ: giữ lời dặn, một khối tóm tắt, và phần mới nhất.
  return { blocks: [...out.slice(0, 2), 'model', ...out.slice(-5)], compacted: true };
}

/** Lỗ IDOR còn lại hay đã vá khi agent báo "đã xong". */
export const holeLeft = (c: Code) => !c.denyTest;
