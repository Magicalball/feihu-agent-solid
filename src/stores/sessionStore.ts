// 会话管理 Store
// 负责会话列表状态管理、当前会话管理、会话 CRUD 操作

import { createSignal } from 'solid-js';
import { createStore, produce } from 'solid-js/store';
import type { Session } from '../types/session';
import {
  fetchSessions as fetchSessionsFromService,
  getCurrentSessionId as getCurrentSessionIdFromService,
  setCurrentSessionId as setCurrentSessionIdToService,
  createSession as createSessionInService,
  updateSessionName as updateSessionNameInService,
  deleteSession as deleteSessionInService,
  fetchSessionHistory as fetchSessionHistoryFromService,
  saveSessionMessages as saveSessionMessagesToService,
  checkSessionHistoryExists as checkSessionHistoryExistsInService,
  updateSessionCurrentAgentId as updateSessionCurrentAgentIdInService,
} from '../services/sessionService';
import { loadSessionMessages, getCurrentMessages, clearCurrentAgent } from './chatStore';
import { clearSelectedAgent, selectAgent } from './agentStore';
import { showToast } from './toastStore';
import { userProfile } from './appStore';

// 会话列表
export const [sessions, setSessions] = createStore<Session[]>([]);

// 当前激活的会话 ID
export const [currentSessionId, setCurrentSessionId] = createSignal<string | null>(null);

// 当前会话（派生值，在组件内调用时会自动建立响应式依赖，避免模块加载时创建 computation）
export const currentSession = (): Session | undefined => {
  const id = currentSessionId();
  return id ? sessions.find(s => s.id === id) : undefined;
};

// 是否为游客模式：与登录状态一致（无 userProfile 即为游客）
export const isGuestMode = (): boolean => !userProfile();

/** @deprecated 请使用 !isGuestMode() 或 appStore.userProfile；保留仅为兼容 */
export const isAuthenticated = (): boolean => !!userProfile();

// 会话操作加载状态
export const [isSessionLoading, setIsSessionLoading] = createSignal(false);

/**
 * 初始化会话列表
 * 加载本地会话列表，如果没有则创建默认会话
 */
export const initializeSessions = async (): Promise<void> => {
  try {
    // 注意：不需要数据迁移
    // 旧数据存储在服务器端（基于 agentId），游客模式无法访问
    // 新数据首次在 localStorage 存储（基于 sessionId），不存在旧格式数据需要迁移
    
    const loadedSessions = fetchSessionsFromService();
    const loadedCurrentSessionId = getCurrentSessionIdFromService();
    
    if (loadedSessions.length === 0) {
      // 如果没有会话，创建默认会话
      const defaultSession = createSessionInService('默认会话');
      // 初始化时直接设置整个数组是合理的
      setSessions([defaultSession]);
      setCurrentSessionId(defaultSession.id);
      setCurrentSessionIdToService(defaultSession.id);

      // 初始化消息为空
      loadSessionMessages([]);
    } else {
      // 加载已有会话
      setSessions(loadedSessions);
      
      // 设置当前会话
      let activeSessionId: string;
      if (loadedCurrentSessionId) {
        const sessionExists = loadedSessions.some(s => s.id === loadedCurrentSessionId);
        if (sessionExists) {
          activeSessionId = loadedCurrentSessionId;
          setCurrentSessionId(activeSessionId);
        } else {
          // 如果当前会话不存在，切换到第一个会话
          activeSessionId = loadedSessions[0].id;
          setCurrentSessionId(activeSessionId);
          setCurrentSessionIdToService(activeSessionId);
        }
      } else {
        // 如果没有当前会话，设置为第一个
        activeSessionId = loadedSessions[0].id;
        setCurrentSessionId(activeSessionId);
        setCurrentSessionIdToService(activeSessionId);
      }

      // 加载当前会话的历史消息
      const messages = fetchSessionHistoryFromService(activeSessionId);
      loadSessionMessages(messages);

      // 恢复该会话的 agent 选择状态
      const activeSession = loadedSessions.find(s => s.id === activeSessionId);
      if (activeSession?.currentAgentId) {
        await selectAgent(activeSession.currentAgentId);
      } else {
        clearSelectedAgent();
        clearCurrentAgent();
      }
    }
  } catch (error) {
    console.error('初始化会话失败:', error);
    showToast('初始化会话失败', 'error', 3000);
  }
};

/**
 * 创建新会话并切换
 * @param name 会话名称（可选）
 */
export const createAndSwitchSession = async (name?: string): Promise<void> => {
  setIsSessionLoading(true);
  try {
    const newSession = createSessionInService(name);
    
    // 添加到会话列表顶部
    setSessions(produce((draft) => {
      draft.unshift(newSession);
    }));
    
    // 切换到新会话
    await switchToSession(newSession.id);
    
    showToast('新会话已创建', 'success', 2000);
  } catch (error) {
    console.error('创建会话失败:', error);
    const errorMessage = error instanceof Error ? error.message : '创建会话失败';
    showToast(errorMessage, 'error', 3000);
    throw error;
  } finally {
    setIsSessionLoading(false);
  }
};

/**
 * 更新当前会话的 Agent 选择并持久化（选择/清除 agent 时调用，同一会话内保留、切换回来可恢复）
 */
export const updateCurrentSessionAgentId = (agentId: string | null): void => {
  const sid = currentSessionId();
  if (!sid) return;
  const idx = sessions.findIndex(s => s.id === sid);
  if (idx === -1) return;
  setSessions(idx, 'currentAgentId', agentId);
  setSessions(idx, 'updatedAt', Date.now());
  updateSessionCurrentAgentIdInService(sid, agentId);
};

/**
 * 切换会话
 * @param sessionId 会话 ID
 */
export const switchToSession = async (sessionId: string): Promise<void> => {
  // 如果正在加载，避免重复切换
  if (isSessionLoading()) {
    return;
  }
  
  // 如果切换的是当前会话，直接返回（避免无效操作）
  if (currentSessionId() === sessionId) {
    return;
  }
  
  setIsSessionLoading(true);
  try {
    const session = sessions.find(s => s.id === sessionId);
    if (!session) {
      throw new Error(`会话 ${sessionId} 不存在`);
    }
    
    // 保存当前会话的消息（如果有）
    await saveCurrentSessionMessages();
    
    // 切换会话 ID
    setCurrentSessionId(sessionId);
    setCurrentSessionIdToService(sessionId);
    
    // 加载新会话的消息
    const messages = fetchSessionHistoryFromService(sessionId);
    loadSessionMessages(messages);

    // 恢复目标会话的 agent 选择状态（切换回来时保留该会话之前的选择）
    if (session.currentAgentId) {
      await selectAgent(session.currentAgentId);
    } else {
      clearSelectedAgent();
      clearCurrentAgent();
    }
  } catch (error) {
    console.error('切换会话失败:', error);
    const errorMessage = error instanceof Error ? error.message : '切换会话失败';
    showToast(errorMessage, 'error', 3000);
    throw error;
  } finally {
    setIsSessionLoading(false);
  }
};

/**
 * 更新会话名称
 * @param sessionId 会话 ID
 * @param name 新名称
 */
export const updateSessionName = async (sessionId: string, name: string): Promise<void> => {
  try {
    // 验证名称
    const trimmedName = name.trim();
    if (trimmedName.length === 0) {
      throw new Error('会话名称不能为空');
    }
    if (trimmedName.length > 50) {
      throw new Error('会话名称不能超过50个字符');
    }
    
    const updatedSession = updateSessionNameInService(sessionId, trimmedName);
    
    // 更新 Store 中的会话
    const sessionIndex = sessions.findIndex(s => s.id === sessionId);
    if (sessionIndex !== -1) {
      setSessions(sessionIndex, updatedSession);
    }
    
    showToast('会话名称已更新', 'success', 2000);
  } catch (error) {
    console.error('更新会话名称失败:', error);
    const errorMessage = error instanceof Error ? error.message : '更新会话名称失败';
    showToast(errorMessage, 'error', 3000);
    throw error;
  }
};

/**
 * 删除会话
 * @param sessionId 会话 ID
 */
export const deleteSession = async (sessionId: string): Promise<void> => {
  setIsSessionLoading(true);
  try {
    // 如果删除的是当前会话，需要先切换
    if (currentSessionId() === sessionId) {
      const remainingSessions = sessions.filter(s => s.id !== sessionId);
      if (remainingSessions.length > 0) {
        // 切换到其他会话
        await switchToSession(remainingSessions[0].id);
      } else {
        // 如果没有其他会话，创建新会话
        await createAndSwitchSession('默认会话');
      }
    }
    
    // 删除会话
    deleteSessionInService(sessionId);
    
    // 从 Store 中移除
    setSessions(produce((draft) => {
      const index = draft.findIndex(s => s.id === sessionId);
      if (index !== -1) {
        draft.splice(index, 1);
      }
    }));
    
    showToast('会话已删除', 'success', 2000);
  } catch (error) {
    console.error('删除会话失败:', error);
    const errorMessage = error instanceof Error ? error.message : '删除会话失败';
    showToast(errorMessage, 'error', 3000);
    throw error;
  } finally {
    setIsSessionLoading(false);
  }
};

/**
 * 保存当前会话的消息
 * 内部方法，在切换会话时调用
 */
const saveCurrentSessionMessages = async (): Promise<void> => {
  const sessionId = currentSessionId();
  if (!sessionId) return;
  
  try {
    // 从 chatStore 获取当前消息
    const messages = getCurrentMessages();
    
    // 保存到本地存储
    saveSessionMessagesToService(sessionId, messages);
    
    // 更新会话的消息数量
    const sessionIndex = sessions.findIndex(s => s.id === sessionId);
    if (sessionIndex !== -1) {
      setSessions(sessionIndex, {
        messageCount: messages.length,
        updatedAt: Date.now(),
      });
    }
  } catch (error) {
    console.warn('保存当前会话消息失败:', error);
    // 不抛出错误，避免影响会话切换
  }
};

/**
 * 同步当前会话消息到存储
 * 在消息发送完成后调用
 */
export const syncCurrentSessionMessages = async (): Promise<void> => {
  await saveCurrentSessionMessages();
  
  // 同步到服务端（登录模式，未来实现）
  // if (!isGuestMode()) {
  //   await syncSessionMessagesToServer(...);
  // }
};

/**
 * 检查当前会话是否有历史消息
 */
export const checkCurrentSessionHistoryExists = (): boolean => {
  const sessionId = currentSessionId();
  if (!sessionId) return false;
  
  return checkSessionHistoryExistsInService(sessionId);
};

