// 会话管理 Store
// 负责会话列表状态管理、当前会话管理；游客仅内存不持久化（刷新即清空），登录走服务端 API

import { createSignal } from 'solid-js';
import { createStore, produce } from 'solid-js/store';
import type { Session } from '../types/session';
import type { ConversationItem } from '../types/session';
import {
  fetchSessionHistory as fetchSessionHistoryFromService,
  saveSessionMessages as saveSessionMessagesToService,
  checkSessionHistoryExists as checkSessionHistoryExistsInService,
  removeSessionMessagesStorage,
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
  getSessionsStorageKey,
} from '../constants/storage';
import type { Message } from '../types/message';
import {
  loadSessionMessages,
  getCurrentMessages,
  getMessagesForSession,
  clearCurrentAgent,
  setDisplaySessionId,
  snapshotDisplayToBackground,
  popBackgroundBuffer,
  isSessionSending,
  clearSessionCache,
  clearMessages,
} from './chatStore';
import { clearSelectedAgent, selectAgent } from './agentStore';
import {
  TOAST_NEW_SESSION_CREATED,
  TOAST_SESSION_DELETED,
  TOAST_SESSION_INIT_FAILED,
  TOAST_SESSION_NAME_UPDATED,
} from '../constants/copy';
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

/** 游客模式：会话消息仅存内存，不写 localStorage，刷新即清空 */
let guestMessagesMap: Record<string, Message[]> = {};

function createGuestSessionInMemory(name?: string): Session {
  const now = Date.now();
  const id = `session-${now}-${Math.random().toString(36).substring(2, 11)}`;
  return {
    id,
    name: name || '默认会话',
    userId: getOrCreateUserId(),
    currentAgentId: null,
    createdAt: now,
    updatedAt: now,
    messageCount: 0,
    isLocal: true,
  };
}

// 会话操作加载状态
export const [isSessionLoading, setIsSessionLoading] = createSignal(false);

/**
 * 清空会话状态（登出时调用，避免切换账户后残留）
 */
export const clearSessionState = (): void => {
  setSessions([]);
  setCurrentSessionId(null);
  setDisplaySessionId(null);
  guestMessagesMap = {};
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
      setDisplaySessionId(activeSessionId || null);
      setCurrentConversationIdToStorage(profile.id, activeSessionId || null);

      if (loadedSessions.length === 0) {
        await createAndSwitchSession('默认会话');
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

    // 游客模式：不持久化，仅内存；刷新即清空；顺带清理旧存储键
    guestMessagesMap = {};
    try {
      const guestUserId = getOrCreateUserId();
      localStorage.removeItem(getSessionsStorageKey(guestUserId));
    } catch {
      // ignore
    }
    const defaultSession = createGuestSessionInMemory('默认会话');
    setSessions([defaultSession]);
    setCurrentSessionId(defaultSession.id);
    setDisplaySessionId(defaultSession.id);
    loadSessionMessages([]);
    clearSelectedAgent();
    clearCurrentAgent();
  } catch (error) {
    console.error('初始化会话失败:', error);
    showToast(TOAST_SESSION_INIT_FAILED, 'error', 3000);
  }
};

/**
 * 创建新会话并切换
 * 游客：本地创建；登录：POST /api/conversations
 * 内部直接调用 performSessionSwitch，由本函数统一管理 isSessionLoading。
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
      await performSessionSwitch(newSession.id);
      showToast(TOAST_NEW_SESSION_CREATED, 'success', 2000);
      return;
    }
    const newSession = createGuestSessionInMemory(name);
    setSessions(produce(draft => { draft.unshift(newSession); }));
    await performSessionSwitch(newSession.id);
    showToast(TOAST_NEW_SESSION_CREATED, 'success', 2000);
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
  // 游客仅内存已通过 setSessions 更新；登录模式后端 PATCH 仅支持 title，不持久化 agent
};

/**
 * 会话切换的核心逻辑（不管理 isSessionLoading，由调用方负责）。
 * 保存当前会话消息 → 切换 currentSessionId → 加载目标会话消息与 Agent。
 */
const performSessionSwitch = async (sessionId: string): Promise<void> => {
  const session = sessions.find(s => s.id === sessionId);
  if (!session) {
    throw new Error(`会话 ${sessionId} 不存在`);
  }

  const previousSessionId = currentSessionId();
  await saveCurrentSessionMessages();

  if (previousSessionId && isSessionSending(previousSessionId)) {
    snapshotDisplayToBackground(previousSessionId);
  }

  setCurrentSessionId(sessionId);
  setDisplaySessionId(sessionId);
  const profile = userProfile();
  if (profile) {
    setCurrentConversationIdToStorage(profile.id, sessionId);
  }

  const buffer = popBackgroundBuffer(sessionId);
  const messages = buffer ?? (isGuestMode()
    ? (guestMessagesMap[sessionId] ?? [])
    : fetchSessionHistoryFromService(sessionId));
  loadSessionMessages(messages);

  if (session.currentAgentId) {
    void selectAgent(session.currentAgentId);
  } else {
    clearSelectedAgent();
    clearCurrentAgent();
  }
};

/**
 * 切换会话（外部入口，供侧边栏列表点击调用）。
 * 自行管理 isSessionLoading，防止重复点击；内部调用 performSessionSwitch。
 */
export const switchToSession = async (sessionId: string): Promise<void> => {
  if (isSessionLoading()) return;
  if (currentSessionId() === sessionId) return;

  setIsSessionLoading(true);
  try {
    await performSessionSwitch(sessionId);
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
      const sessionIndex = sessions.findIndex(s => s.id === sessionId);
      if (sessionIndex !== -1) {
        setSessions(sessionIndex, { name: trimmedName, updatedAt: Date.now() });
      }
    }
    showToast(TOAST_SESSION_NAME_UPDATED, 'success', 2000);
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
 * 若删除的是当前会话，先通过 performSessionSwitch 切到其他会话。
 */
export const deleteSession = async (sessionId: string): Promise<void> => {
  setIsSessionLoading(true);
  try {
    if (currentSessionId() === sessionId) {
      const remaining = sessions.filter(s => s.id !== sessionId);
      if (remaining.length > 0) {
        await performSessionSwitch(remaining[0].id);
      } else {
        await createAndSwitchSession('默认会话');
      }
    }

    if (userProfile()) {
      await deleteConversation(Number(sessionId));
    } else {
      delete guestMessagesMap[sessionId];
    }
    setSessions(produce(draft => {
      const index = draft.findIndex(s => s.id === sessionId);
      if (index !== -1) draft.splice(index, 1);
    }));
    clearSessionCache(sessionId);
    removeSessionMessagesStorage(sessionId);
    showToast(TOAST_SESSION_DELETED, 'success', 2000);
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
    if (isGuestMode()) {
      guestMessagesMap[sessionId] = messages;
    } else {
      saveSessionMessagesToService(sessionId, messages, undefined);
    }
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
};

/**
 * 同步指定会话的消息到存储（用于后台流式结束后持久化该会话的消息）
 */
export const syncSessionMessages = async (sessionId: string): Promise<void> => {
  try {
    const messages = getMessagesForSession(sessionId);
    if (isGuestMode()) {
      guestMessagesMap[sessionId] = messages;
    } else {
      saveSessionMessagesToService(sessionId, messages, undefined);
    }
    const sessionIndex = sessions.findIndex(s => s.id === sessionId);
    if (sessionIndex !== -1) {
      setSessions(sessionIndex, {
        messageCount: messages.length,
        updatedAt: Date.now(),
      });
    }
  } catch (error) {
    console.warn('保存会话消息失败:', error);
  }
};

/**
 * 检查当前会话是否有历史消息
 */
export const checkCurrentSessionHistoryExists = (): boolean => {
  const sessionId = currentSessionId();
  if (!sessionId) return false;
  if (isGuestMode()) {
    const list = guestMessagesMap[sessionId];
    return Array.isArray(list) && list.length > 0;
  }
  return checkSessionHistoryExistsInService(sessionId);
};

/**
 * 清空当前会话的聊天记录（内存 + 持久化），恢复为空会话状态。
 * 不删除会话，不影响已有分享链接。
 */
export const clearCurrentSessionMessages = (): void => {
  const sessionId = currentSessionId();
  if (!sessionId) return;
  clearMessages();
  clearSessionCache(sessionId);
  try {
    if (isGuestMode()) {
      guestMessagesMap[sessionId] = [];
    } else {
      saveSessionMessagesToService(sessionId, [], undefined);
    }
    const sessionIndex = sessions.findIndex(s => s.id === sessionId);
    if (sessionIndex !== -1) {
      setSessions(sessionIndex, {
        messageCount: 0,
        updatedAt: Date.now(),
      });
    }
  } catch (error) {
    console.warn('清空当前会话消息失败:', error);
  }
};

