// 消息相关类型定义

export type MessageRole = 'user' | 'assistant';

export interface Message {
  id: string;
  role: MessageRole;
  content: string;
  reasoningContent?: string;  // 深度思考内容（可选）
  timestamp: number;
  isStreaming?: boolean;
}

