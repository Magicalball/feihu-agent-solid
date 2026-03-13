/**
 * EditBlock 接受/拒绝状态：按 blockId 持久化，避免父级重渲染导致组件重挂载时状态丢失
 */
import { createSignal } from 'solid-js';

export type EditBlockDecision = 'pending' | 'accepted' | 'rejected';

const [decisions, setDecisions] = createSignal<Record<string, EditBlockDecision>>({});

export function getEditBlockDecision(blockId: string): EditBlockDecision {
  return decisions()[blockId] ?? 'pending';
}

export function setEditBlockDecision(blockId: string, value: EditBlockDecision): void {
  setDecisions((prev) => ({ ...prev, [blockId]: value }));
}

/** 供 EditBlock 订阅，保证响应式 */
export { decisions as editBlockDecisions };
