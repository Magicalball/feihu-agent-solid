// 消息相关类型定义

export type MessageRole = 'user' | 'assistant';

/** 编辑块决策（分享快照用，用于分享页只读展示时保留红/绿背景） */
export type EditBlockDecision = 'pending' | 'accepted' | 'rejected';

export interface Message {
  id: string;
  role: MessageRole;
  content: string;
  reasoningContent?: string;  // 深度思考内容（可选）
  timestamp: number;
  isStreaming?: boolean;
  /** 关联的 Agent ID（可选，用于显示消息来源） */
  agentId?: string;
  /** 用户消息附带的上传文件显示名（仅用于展示） */
  attachedFileNames?: string[];
  /** 分享快照中每条消息的编辑块决策，分享页只读渲染时用 */
  editDecisions?: EditBlockDecision[];
  /** 分享快照中块级 edit 已解析为带颜色标记的串，分享页整体渲染用；无则用 content + editDecisions */
  resolvedContent?: string;
  /** 保存修改前的原始内容（用于回退修改） */
  originalContent?: string;
  /** 是否已执行过保存修改 */
  hasSavedEdits?: boolean;
}

