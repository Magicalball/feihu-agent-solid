// 会话相关类型定义

import type { Message } from './message';

/**
 * 会话元数据（前端）
 */
export interface Session {
  /** 会话唯一标识 */
  id: string;
  /** 会话名称（用户可编辑） */
  name: string;
  /** 用户 ID（游客模式为本地生成的 ID，登录模式为服务器用户 ID） */
  userId: string;
  /** 当前使用的 Agent ID（可选） */
  currentAgentId: string | null;
  /** 创建时间（时间戳） */
  createdAt: number;
  /** 最后更新时间（时间戳） */
  updatedAt: number;
  /** 消息数量（用于显示） */
  messageCount: number;
  /** 是否为本地会话（游客模式），默认为 false（登录模式） */
  isLocal?: boolean;
}

/**
 * 会话完整数据（包含消息）
 */
export interface SessionWithMessages extends Session {
  /** 消息列表 */
  messages: Message[];
}

/**
 * 服务端会话数据结构（新，仅用于登录模式）
 * 注意：此接口用于未来登录模式的服务器端数据交互
 */
export interface ChatSession {
  /** 会话 ID（替代 agentId） */
  sessionId: string;
  /** 用户 ID */
  userId: string;
  /** 会话名称 */
  name: string;
  /** 消息列表 */
  messages: Message[];
  /** 当前 Agent ID（可选） */
  currentAgentId?: string | null;
  /** 创建时间（时间戳） */
  createdAt: number;
  /** 更新时间（时间戳） */
  updatedAt: number;
}

/**
 * 本地会话存储结构（游客模式，存储在 localStorage）
 */
export interface LocalSessionStorage {
  /** 会话列表 */
  sessions: Session[];
  /** 当前激活的会话 ID */
  currentSessionId: string | null;
  /** 存储版本号（用于未来迁移） */
  version: string;
}

// ---------- 服务端会话 API（登录模式，与后端 /api/conversations 一致） ----------

/** 服务端返回的单条会话（驼峰与后端 DTO 一致） */
export interface ConversationItem {
  id: number;
  userId: number;
  agentId: string | null;
  title: string;
  createdAt: string;
  updatedAt: string;
}

/** 分页结果 */
export interface ConversationPageResult {
  page: number;
  size: number;
  total: number;
  list: ConversationItem[];
}

/** 创建会话请求体 */
export interface CreateConversationRequest {
  agentId?: string | null;
  title?: string | null;
}

/** 更新会话请求体（仅标题） */
export interface UpdateConversationRequest {
  title: string;
}

