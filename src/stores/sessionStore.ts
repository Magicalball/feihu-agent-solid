// 会话管理 Store
// 负责会话列表状态管理、当前会话管理；游客走本地存储（按 userId 隔离），登录走服务端 API

import { createSignal } from 'solid-js';
import { createStore, produce } from 'solid-js/store';
import type { Session } from '../types/session';
import type { ConversationItem } from '../types/session';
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
import {
  fetchConversationsPage,
  createConversation,
  updateConversation,
  deleteConversation,
} from '../services/conversationService';
import { getOrCreateUserId } from '../services/userService';
import {
  getCurrentConversationIdFromStorage,
  setCurrentConversationIdToStorage,
} from '../constants/storage';
import { loadSessionMessages, getCurrentMessages, clearCurrentAgent } from './chatStore';
import { clearSelectedAgent, selectAgent } from './agentStore';
import { showToast } from './toastStore';
import { userProfile } from './appStore';

function parseUtcToTs(iso: string | undefined): number {
  return iso ? new Date(iso).getTime() : 0;
}

function mapConversationToSession(item: ConversationItem, userId: string): Session {
  return {
    id: String(item.id),
    name: item.title || '新对话',
    userId,
    currentAgentId: item.agentId ?? null,
    createdAt: parseUtcToTs(item.createdAt),
    updatedAt: parseUtcToTs(item.updatedAt),
    messageCount: 0,
    isLocal: false,
  };
}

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
 * 清空会话状态（登出时调用，避免切换账户后残留）
 */
export const clearSessionState = (): void => {
  setSessions([]);
  setCurrentSessionId(null);
};

/**
 * 初始化会话列表
 * 游客：从 localStorage 按 guestUserId 拉取；登录：从服务端 GET /api/conversations 拉取
 */
export const initializeSessions = async (): Promise<void> => {
  try {
    const profile = userProfile();
    if (profile) {
      // 登录模式：从服务端拉取当前用户会话列表
      const page = await fetchConversationsPage(0, 20);
      const userIdStr = String(profile.id);
      const loadedSessions: Session[] = page.list.map(item => mapConversationToSession(item, userIdStr));
      setSessions(loadedSessions);

      let activeSessionId: string;
      const storedId = getCurrentConversationIdFromStorage(profile.id);
      if (storedId && loadedSessions.some(s => s.id === storedId)) {
        activeSessionId = storedId;
      } else {
        activeSessionId = loadedSessions.length > 0 ? loadedSessions[0].id : '';
      }
      setCurrentSessionId(activeSessionId || null);
      setCurrentConversationIdToStorage(profile.id, activeSessionId || null);

      if (loadedSessions.length === 0) {
        loadSessionMessages([]);
        clearSelectedAgent();
        clearCurrentAgent();
        return;
      }
      const messages = fetchSessionHistoryFromService(activeSessionId);
      loadSessionMessages(messages);
      const activeSession = loadedSessions.find(s => s.id === activeSessionId);
      if (activeSession?.currentAgentId) {
        await selectAgent(activeSession.currentAgentId);
      } else {
        clearSelectedAgent();
        clearCurrentAgent();
      }
      return;
    }

    // 游客模式：按 guestUserId 隔离的本地存储
    const guestUserId = getOrCreateUserId();
    const loadedSessions = fetchSessionsFromService(guestUserId);
    const loadedCurrentSessionId = getCurrentSessionIdFromService(guestUserId);

    if (loadedSessions.length === 0) {
      const defaultSession = createSessionInService(guestUserId, '默认会话');
      setSessions([defaultSession]);
      setCurrentSessionId(defaultSession.id);
      setCurrentSessionIdToService(guestUserId, defaultSession.id);
      loadSessionMessages([]);
      return;
    }

    setSessions(loadedSessions);
    let activeSessionId: string;
    if (loadedCurrentSessionId && loadedSessions.some(s => s.id === loadedCurrentSessionId)) {
      activeSessionId = loadedCurrentSessionId;
    } else {
      activeSessionId = loadedSessions[0].id;
      setCurrentSessionIdToService(guestUserId, activeSessionId);
    }
    setCurrentSessionId(activeSessionId);
    const messages = fetchSessionHistoryFromService(activeSessionId);
    loadSessionMessages(messages);
    const activeSession = loadedSessions.find(s => s.id === activeSessionId);
    if (activeSession?.currentAgentId) {
      await selectAgent(activeSession.currentAgentId);
    } else {
      clearSelectedAgent();
      clearCurrentAgent();
    }
  } catch (error) {
    console.error('初始化会话失败:', error);
    showToast('初始化会话失败', 'error', 3000);
  }
};

/**
 * 创建新会话并切换
 * 游客：本地创建；登录：POST /api/conversations
 */
export const createAndSwitchSession = async (name?: string): Promise<void> => {
  const profile = userProfile();
  setIsSessionLoading(true);
  try {
    if (profile) {
      const created = await createConversation({ title: name || '新对话' });
      const userIdStr = String(profile.id);
      const newSession = mapConversationToSession(created, userIdStr);
      setSessions(produce(draft => { draft.unshift(newSession); }));
      setCurrentSessionId(newSession.id);
      setCurrentConversationIdToStorage(profile.id, newSession.id);
      loadSessionMessages([]);
      clearSelectedAgent();
      clearCurrentAgent();
      showToast('新会话已创建', 'success', 2000);
      return;
    }
    const guestUserId = getOrCreateUserId();
    const newSession = createSessionInService(guestUserId, name);
    setSessions(produce(draft => { draft.unshift(newSession); }));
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
 * 更新当前会话的 Agent 选择并持久化（选择/清除 agent 时调用）
 * 游客：写回本地；登录：仅更新本地 store（后端 PATCH 仅支持 title）
 */
export const updateCurrentSessionAgentId = (agentId: string | null): void => {
  const sid = currentSessionId();
  if (!sid) return;
  const idx = sessions.findIndex(s => s.id === sid);
  if (idx === -1) return;
  setSessions(idx, 'currentAgentId', agentId);
  setSessions(idx, 'updatedAt', Date.now());
  if (isGuestMode()) {
    updateSessionCurrentAgentIdInService(getOrCreateUserId(), sid, agentId);
  }
};

/**
 * 切换会话
 * 登录模式会持久化当前会话 ID 到 localStorage（按用户隔离）。
 * 不 await selectAgent，避免拉取参数接口挂起导致 finally 不执行、isSessionLoading 长期为 true 阻塞整列点击。
 */
export const switchToSession = async (sessionId: string): Promise<void> => {
  if (isSessionLoading()) return;
  if (currentSessionId() === sessionId) return;

  setIsSessionLoading(true);
  try {
    const session = sessions.find(s => s.id === sessionId);
    if (!session) {
      throw new Error(`会话 ${sessionId} 不存在`);
    }
    await saveCurrentSessionMessages();

    setCurrentSessionId(sessionId);
    const profile = userProfile();
    if (profile) {
      setCurrentConversationIdToStorage(profile.id, sessionId);
    } else {
      setCurrentSessionIdToService(getOrCreateUserId(), sessionId);
    }

    const messages = fetchSessionHistoryFromService(sessionId);
    loadSessionMessages(messages);
    if (session.currentAgentId) {
      void selectAgent(session.currentAgentId);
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
 * 游客：写回本地；登录：PATCH /api/conversations/{id}
 */
export const updateSessionName = async (sessionId: string, name: string): Promise<void> => {
  const trimmedName = name.trim();
  if (trimmedName.length === 0) throw new Error('会话名称不能为空');
  if (trimmedName.length > 50) throw new Error('会话名称不能超过50个字符');

  try {
    if (userProfile()) {
      const updated = await updateConversation(Number(sessionId), { title: trimmedName });
      const userIdStr = String(updated.userId);
      const session: Session = mapConversationToSession(updated, userIdStr);
      const sessionIndex = sessions.findIndex(s => s.id === sessionId);
      if (sessionIndex !== -1) {
        setSessions(sessionIndex, session);
      }
    } else {
      const updatedSession = updateSessionNameInService(getOrCreateUserId(), sessionId, trimmedName);
      const sessionIndex = sessions.findIndex(s => s.id === sessionId);
      if (sessionIndex !== -1) {
        setSessions(sessionIndex, updatedSession);
      }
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
 * 游客：从本地删除；登录：DELETE /api/conversations/{id}
 */
export const deleteSession = async (sessionId: string): Promise<void> => {
  setIsSessionLoading(true);
  try {
    if (currentSessionId() === sessionId) {
      const remaining = sessions.filter(s => s.id !== sessionId);
      if (remaining.length > 0) {
        await switchToSession(remaining[0].id);
      } else {
        await createAndSwitchSession('默认会话');
      }
    }

    if (userProfile()) {
      await deleteConversation(Number(sessionId));
    } else {
      deleteSessionInService(getOrCreateUserId(), sessionId);
    }
    setSessions(produce(draft => {
      const index = draft.findIndex(s => s.id === sessionId);
      if (index !== -1) draft.splice(index, 1);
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
 * 保存当前会话的消息（切换会话前调用）
 * 游客：同时更新该游客会话列表中的 messageCount；登录：仅写消息到本地（按会话 ID 存）
 */
const saveCurrentSessionMessages = async (): Promise<void> => {
  const sessionId = currentSessionId();
  if (!sessionId) return;
  try {
    const messages = getCurrentMessages();
    const guestUserId = isGuestMode() ? getOrCreateUserId() : undefined;
    saveSessionMessagesToService(sessionId, messages, guestUserId);
    const sessionIndex = sessions.findIndex(s => s.id === sessionId);
    if (sessionIndex !== -1) {
      setSessions(sessionIndex, {
        messageCount: messages.length,
        updatedAt: Date.now(),
      });
    }
  } catch (error) {
    console.warn('保存当前会话消息失败:', error);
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

