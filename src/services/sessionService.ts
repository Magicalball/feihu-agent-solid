// 会话服务（游客模式）
// 负责会话的本地存储操作：创建、读取、更新、删除

import type { Session, LocalSessionStorage } from '../types/session';
import type { Message } from '../types/message';
import { SESSIONS_STORAGE_KEY, getSessionMessagesKey, STORAGE_VERSION } from '../constants/storage';
import { getOrCreateUserId } from './userService';

/**
 * 从 localStorage 加载会话列表
 * @returns 会话列表
 */
export const fetchSessions = (): Session[] => {
  try {
    const data = localStorage.getItem(SESSIONS_STORAGE_KEY);
    if (!data) {
      return [];
    }
    
    const storage: LocalSessionStorage = JSON.parse(data);
    
    // 验证版本号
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
 * 保存会话列表到 localStorage
 * @param sessions 会话列表
 * @param currentSessionId 当前激活的会话 ID
 */
export const saveSessions = (sessions: Session[], currentSessionId: string | null): void => {
  try {
    const storage: LocalSessionStorage = {
      sessions,
      currentSessionId,
      version: STORAGE_VERSION,
    };
    
    localStorage.setItem(SESSIONS_STORAGE_KEY, JSON.stringify(storage));
  } catch (error) {
    console.error('保存会话列表失败:', error);
    
    // 如果是存储空间不足，抛出错误
    if (error instanceof DOMException && error.name === 'QuotaExceededError') {
      throw new Error('存储空间不足，请清理旧会话或登录以使用服务器存储');
    }
    
    throw error;
  }
};

/**
 * 获取当前激活的会话 ID
 * @returns 当前会话 ID 或 null
 */
export const getCurrentSessionId = (): string | null => {
  try {
    const data = localStorage.getItem(SESSIONS_STORAGE_KEY);
    if (!data) {
      return null;
    }
    
    const storage: LocalSessionStorage = JSON.parse(data);
    return storage.currentSessionId || null;
  } catch (error) {
    console.error('获取当前会话 ID 失败:', error);
    return null;
  }
};

/**
 * 设置当前激活的会话 ID
 * @param sessionId 会话 ID
 */
export const setCurrentSessionId = (sessionId: string | null): void => {
  try {
    const data = localStorage.getItem(SESSIONS_STORAGE_KEY);
    const storage: LocalSessionStorage = data 
      ? JSON.parse(data)
      : { sessions: [], currentSessionId: null, version: STORAGE_VERSION };
    
    storage.currentSessionId = sessionId;
    storage.version = STORAGE_VERSION;
    
    localStorage.setItem(SESSIONS_STORAGE_KEY, JSON.stringify(storage));
  } catch (error) {
    console.error('设置当前会话 ID 失败:', error);
    throw error;
  }
};

/**
 * 创建新会话
 * @param name 会话名称（可选，不提供时使用默认名称）
 * @returns 新创建的会话
 */
export const createSession = (name?: string): Session => {
  const userId = getOrCreateUserId();
  const now = Date.now();
  const sessionId = `session-${now}-${Math.random().toString(36).substring(2, 11)}`;
  
  const session: Session = {
    id: sessionId,
    name: name || `会话 ${new Date(now).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })}`,
    userId,
    currentAgentId: null,
    createdAt: now,
    updatedAt: now,
    messageCount: 0,
    isLocal: true, // 游客模式标记为本地会话
  };
  
  // 添加到会话列表
  const sessions = fetchSessions();
  sessions.unshift(session); // 新会话添加到列表顶部
  saveSessions(sessions, sessionId);
  
  return session;
};

/**
 * 更新会话名称
 * @param sessionId 会话 ID
 * @param name 新名称
 * @returns 更新后的会话
 */
export const updateSessionName = (sessionId: string, name: string): Session => {
  const sessions = fetchSessions();
  const sessionIndex = sessions.findIndex(s => s.id === sessionId);
  
  if (sessionIndex === -1) {
    throw new Error(`会话 ${sessionId} 不存在`);
  }
  
  const session = sessions[sessionIndex];
  session.name = name;
  session.updatedAt = Date.now();
  
  saveSessions(sessions, getCurrentSessionId());

  return session;
};

/**
 * 更新会话的当前 Agent ID（用于同一会话内保留选择、切换回来恢复）
 */
export const updateSessionCurrentAgentId = (sessionId: string, currentAgentId: string | null): void => {
  const sessions = fetchSessions();
  const sessionIndex = sessions.findIndex(s => s.id === sessionId);
  if (sessionIndex === -1) return;
  sessions[sessionIndex].currentAgentId = currentAgentId;
  sessions[sessionIndex].updatedAt = Date.now();
  saveSessions(sessions, getCurrentSessionId());
};

/**
 * 删除会话
 * @param sessionId 会话 ID
 */
export const deleteSession = (sessionId: string): void => {
  // 删除会话
  const sessions = fetchSessions();
  const filteredSessions = sessions.filter(s => s.id !== sessionId);
  
  if (filteredSessions.length === sessions.length) {
    throw new Error(`会话 ${sessionId} 不存在`);
  }
  
  // 如果删除的是当前会话，切换到其他会话或设为 null
  const currentSessionId = getCurrentSessionId();
  let newCurrentSessionId = currentSessionId;
  
  if (currentSessionId === sessionId) {
    newCurrentSessionId = filteredSessions.length > 0 ? filteredSessions[0].id : null;
  }
  
  saveSessions(filteredSessions, newCurrentSessionId);
  
  // 删除会话消息
  try {
    const messagesKey = getSessionMessagesKey(sessionId);
    localStorage.removeItem(messagesKey);
  } catch (error) {
    console.warn('删除会话消息失败:', error);
    // 不抛出错误，因为会话已删除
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
 */
export const saveSessionMessages = (sessionId: string, messages: Message[]): void => {
  try {
    const messagesKey = getSessionMessagesKey(sessionId);
    
    // 验证消息数组
    if (!Array.isArray(messages)) {
      throw new Error('消息数据格式错误');
    }
    
    localStorage.setItem(messagesKey, JSON.stringify(messages));
    
    // 更新会话的消息数量
    const sessions = fetchSessions();
    const sessionIndex = sessions.findIndex(s => s.id === sessionId);
    
    if (sessionIndex !== -1) {
      sessions[sessionIndex].messageCount = messages.length;
      sessions[sessionIndex].updatedAt = Date.now();
      saveSessions(sessions, getCurrentSessionId());
    }
  } catch (error) {
    console.error(`保存会话 ${sessionId} 消息失败:`, error);
    
    // 如果是存储空间不足，抛出更友好的错误
    if (error instanceof DOMException && error.name === 'QuotaExceededError') {
      throw new Error('额度不足，请清理旧会话或登录以体验全部功能');
    }
    
    // 如果是其他错误，包装为通用错误
    if (error instanceof Error) {
      throw error;
    }
    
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

