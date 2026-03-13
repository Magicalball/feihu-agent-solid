/**
 * 分享快照：按消息收集编辑块决策，供分享页用只读 EditBlock 保留背景色、隐藏「修改前/修改后」文字；
 * 块级 edit 可生成带颜色标记的 resolvedContent，分享页整体渲染为完整表格并保留红/绿。
 */
import { extractEditBlocks, hasTableBlockWithPlaceholder } from './editParser';
import { editBlockDecisions } from '../stores/editBlockStore';
import type { EditBlockDecision } from '../stores/editBlockStore';

/** 分享页解析用：带颜色类型的 edit 块起止标记（仅块级 edit 写入快照时使用） */
export const SHARE_EDIT_AFTER = '\x00SHARE_EDIT_AFTER\x00';
export const SHARE_EDIT_BEFORE = '\x00SHARE_EDIT_BEFORE\x00';
export const END_SHARE_EDIT = '\x00END_SHARE_EDIT\x00';

/**
 * 获取某条消息所有编辑块的当前决策（用于写入快照，分享页还原红/绿块）
 */
export function getEditDecisionsForMessage(content: string, messageId: string): EditBlockDecision[] {
  const { editBlocks } = extractEditBlocks(content);
  if (editBlocks.length === 0) return [];
  const decisions = editBlockDecisions();
  return editBlocks.map((_, i) => decisions[`${messageId}-edit-${i}`] ?? 'pending');
}

/**
 * 按决策将块级 edit 占位符替换为带颜色标记的片段，供分享页整体渲染。
 * 仅当无「表格内 edit」时生成；有表格内占位符时返回 null，沿用 content + editDecisions 路径。
 */
export function buildResolvedContentWithColorMarkers(
  content: string,
  editDecisions: EditBlockDecision[]
): string | null {
  const { processedContent, editBlocks } = extractEditBlocks(content);
  if (editBlocks.length === 0) return null;
  if (hasTableBlockWithPlaceholder(processedContent)) return null;

  const out = processedContent.replace(/\x00EDIT(\d+)\x00/g, (_match, idxStr) => {
    const i = parseInt(idxStr, 10);
    if (i < 0 || i >= editBlocks.length) return _match;
    const block = editBlocks[i];
    const decision = editDecisions[i] ?? 'pending';
    const showAfter = decision === 'accepted' || decision === 'pending';
    const text = showAfter ? block.result : block.context;
    const marker = showAfter ? SHARE_EDIT_AFTER : SHARE_EDIT_BEFORE;
    return `${marker}\n${text}\n${END_SHARE_EDIT}`;
  });
  return out;
}
