// 会话服务（游客模式）
// 负责会话的本地存储操作：按 guestUserId 隔离，创建、读取、更新、删除

import type { Session, LocalSessionStorage } from '../types/session';
import type { Message } from '../types/message';
import { getSessionsStorageKey, getSessionMessagesKey, STORAGE_VERSION } from '../constants/storage';

/**
 * 从 localStorage 加载指定游客的会话列表
 * @param guestUserId 游客用户 ID，用于隔离存储
 */
export const fetchSessions = (guestUserId: string): Session[] => {
  try {
    const key = getSessionsStorageKey(guestUserId);
    const data = localStorage.getItem(key);
    if (!data) {
      return [];
    }
    
    const storage: LocalSessionStorage = JSON.parse(data);
    
    if (storage.version !== STORAGE_VERSION) {
      console.warn('存储版本不匹配，可能需要迁移');
    }
    
    return storage.sessions || [];
  } catch (error) {
    console.error('加载会话列表失败:', error);
    return [];
  }
};

/**
 * 保存会话列表到 localStorage（按游客隔离）
 */
export const saveSessions = (
  guestUserId: string,
  sessions: Session[],
  currentSessionId: string | null
): void => {
  try {
    const key = getSessionsStorageKey(guestUserId);
    const storage: LocalSessionStorage = {
      sessions,
      currentSessionId,
      version: STORAGE_VERSION,
    };
    localStorage.setItem(key, JSON.stringify(storage));
  } catch (error) {
    console.error('保存会话列表失败:', error);
    if (error instanceof DOMException && error.name === 'QuotaExceededError') {
      throw new Error('存储空间不足，请清理旧会话或登录以使用服务器存储');
    }
    throw error;
  }
};

/**
 * 获取当前激活的会话 ID（按游客隔离）
 */
export const getCurrentSessionId = (guestUserId: string): string | null => {
  try {
    const key = getSessionsStorageKey(guestUserId);
    const data = localStorage.getItem(key);
    if (!data) return null;
    const storage: LocalSessionStorage = JSON.parse(data);
    return storage.currentSessionId || null;
  } catch (error) {
    console.error('获取当前会话 ID 失败:', error);
    return null;
  }
};

/**
 * 设置当前激活的会话 ID（按游客隔离）
 */
export const setCurrentSessionId = (guestUserId: string, sessionId: string | null): void => {
  try {
    const key = getSessionsStorageKey(guestUserId);
    const data = localStorage.getItem(key);
    const storage: LocalSessionStorage = data
      ? JSON.parse(data)
      : { sessions: [], currentSessionId: null, version: STORAGE_VERSION };
    storage.currentSessionId = sessionId;
    storage.version = STORAGE_VERSION;
    localStorage.setItem(key, JSON.stringify(storage));
  } catch (error) {
    console.error('设置当前会话 ID 失败:', error);
    throw error;
  }
};

/**
 * 创建新会话（游客模式，写入当前游客的存储）
 * @param guestUserId 游客用户 ID
 * @param name 会话名称（可选）
 */
export const createSession = (guestUserId: string, name?: string): Session => {
  const now = Date.now();
  const sessionId = `session-${now}-${Math.random().toString(36).substring(2, 11)}`;
  const session: Session = {
    id: sessionId,
    name: name || `会话 ${new Date(now).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })}`,
    userId: guestUserId,
    currentAgentId: null,
    createdAt: now,
    updatedAt: now,
    messageCount: 0,
    isLocal: true,
  };
  const sessions = fetchSessions(guestUserId);
  sessions.unshift(session);
  saveSessions(guestUserId, sessions, sessionId);
  return session;
};

/**
 * 更新会话名称（游客模式）
 */
export const updateSessionName = (
  guestUserId: string,
  sessionId: string,
  name: string
): Session => {
  const sessions = fetchSessions(guestUserId);
  const sessionIndex = sessions.findIndex(s => s.id === sessionId);
  if (sessionIndex === -1) {
    throw new Error(`会话 ${sessionId} 不存在`);
  }
  const session = sessions[sessionIndex];
  session.name = name;
  session.updatedAt = Date.now();
  saveSessions(guestUserId, sessions, getCurrentSessionId(guestUserId));
  return session;
};

/**
 * 更新会话的当前 Agent ID（游客模式）
 */
export const updateSessionCurrentAgentId = (
  guestUserId: string,
  sessionId: string,
  currentAgentId: string | null
): void => {
  const sessions = fetchSessions(guestUserId);
  const sessionIndex = sessions.findIndex(s => s.id === sessionId);
  if (sessionIndex === -1) return;
  sessions[sessionIndex].currentAgentId = currentAgentId;
  sessions[sessionIndex].updatedAt = Date.now();
  saveSessions(guestUserId, sessions, getCurrentSessionId(guestUserId));
};

/**
 * 删除会话（游客模式）
 */
export const deleteSession = (guestUserId: string, sessionId: string): void => {
  const sessions = fetchSessions(guestUserId);
  const filteredSessions = sessions.filter(s => s.id !== sessionId);
  if (filteredSessions.length === sessions.length) {
    throw new Error(`会话 ${sessionId} 不存在`);
  }
  const current = getCurrentSessionId(guestUserId);
  const newCurrent = current === sessionId
    ? (filteredSessions.length > 0 ? filteredSessions[0].id : null)
    : current;
  saveSessions(guestUserId, filteredSessions, newCurrent);
  removeSessionMessagesStorage(sessionId);
};

/**
 * 仅移除该会话在 localStorage 中的消息缓存（游客/登录删除会话时统一调用）
 */
export const removeSessionMessagesStorage = (sessionId: string): void => {
  try {
    localStorage.removeItem(getSessionMessagesKey(sessionId));
  } catch (error) {
    console.warn('删除会话消息缓存失败:', error);
  }
};

/**
 * 从 localStorage 加载会话历史消息
 * @param sessionId 会话 ID
 * @returns 消息列表
 */
export const fetchSessionHistory = (sessionId: string): Message[] => {
  try {
    const messagesKey = getSessionMessagesKey(sessionId);
    const data = localStorage.getItem(messagesKey);
    
    if (!data) {
      return [];
    }
    
    const messages: Message[] = JSON.parse(data);
    return messages || [];
  } catch (error) {
    console.error(`加载会话 ${sessionId} 历史消息失败:`, error);
    return [];
  }
};

/**
 * 保存会话消息到 localStorage
 * @param sessionId 会话 ID
 * @param messages 消息列表
 * @param guestUserId 游客用户 ID；传入时同时更新该游客会话列表中的 messageCount
 */
export const saveSessionMessages = (
  sessionId: string,
  messages: Message[],
  guestUserId?: string
): void => {
  try {
    const messagesKey = getSessionMessagesKey(sessionId);
    if (!Array.isArray(messages)) {
      throw new Error('消息数据格式错误');
    }
    localStorage.setItem(messagesKey, JSON.stringify(messages));

    if (guestUserId) {
      const sessions = fetchSessions(guestUserId);
      const sessionIndex = sessions.findIndex(s => s.id === sessionId);
      if (sessionIndex !== -1) {
        sessions[sessionIndex].messageCount = messages.length;
        sessions[sessionIndex].updatedAt = Date.now();
        saveSessions(guestUserId, sessions, getCurrentSessionId(guestUserId));
      }
    }
  } catch (error) {
    console.error(`保存会话 ${sessionId} 消息失败:`, error);
    if (error instanceof DOMException && error.name === 'QuotaExceededError') {
      throw new Error('额度不足，请清理旧会话或登录以体验全部功能');
    }
    if (error instanceof Error) throw error;
    throw new Error('保存会话消息失败');
  }
};

/**
 * 检查会话是否存在历史消息
 * @param sessionId 会话 ID
 * @returns 是否存在历史消息
 */
export const checkSessionHistoryExists = (sessionId: string): boolean => {
  try {
    const messagesKey = getSessionMessagesKey(sessionId);
    const data = localStorage.getItem(messagesKey);
    
    if (!data) {
      return false;
    }
    
    const messages: Message[] = JSON.parse(data);
    return Array.isArray(messages) && messages.length > 0;
  } catch (error) {
    console.error(`检查会话 ${sessionId} 历史消息失败:`, error);
    return false;
  }
};

