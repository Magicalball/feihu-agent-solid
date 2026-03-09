// 存储键名常量（localStorage / sessionStorage）

// 用户 ID 存储键名
export const USER_ID_KEY = 'agent_user_id';

// 认证与登录状态（设计文档 4.1）
/** Access Token，请求头 Authorization: Bearer {accessToken} */
export const ACCESS_TOKEN_KEY = 'agent_access_token';
/** Refresh Token，用于 POST /api/auth/refresh */
export const REFRESH_TOKEN_KEY = 'agent_refresh_token';
/** 当前用户简要信息（id、username、roles 等），用于 UI 展示 */
export const USER_PROFILE_KEY = 'agent_user_profile';
/** 是否已走过 Start，再次进入时跳过欢迎页 */
export const HAS_STARTED_KEY = 'agent_has_started';

// 会话相关存储键名（按账户隔离）
/**
 * 游客模式：按本地用户 ID 隔离会话列表，避免多账户共用
 * @param guestUserId 游客用户 ID（如 getOrCreateUserId()）
 */
export const getSessionsStorageKey = (guestUserId: string): string => {
  return `agent_sessions_${guestUserId}`;
};

/**
 * 登录模式：当前选中的会话 ID，按用户隔离（便于刷新后恢复）
 * @param userId 登录用户 ID（如 userProfile().id）
 */
export const getCurrentConversationIdKey = (userId: number): string => {
  return `agent_current_conversation_${userId}`;
};

/**
 * 获取登录用户当前会话 ID（localStorage）
 */
export const getCurrentConversationIdFromStorage = (userId: number): string | null => {
  try {
    return localStorage.getItem(getCurrentConversationIdKey(userId));
  } catch {
    return null;
  }
};

/**
 * 设置登录用户当前会话 ID（localStorage）
 */
export const setCurrentConversationIdToStorage = (userId: number, conversationId: string | null): void => {
  try {
    const key = getCurrentConversationIdKey(userId);
    if (conversationId == null) {
      localStorage.removeItem(key);
    } else {
      localStorage.setItem(key, conversationId);
    }
  } catch {
    // ignore
  }
};

/**
 * 获取会话消息存储键名（会话维度，游客与登录均可用）
 * @param sessionId 会话 ID（游客为 session-xxx，登录为服务端 id 字符串）
 */
export const getSessionMessagesKey = (sessionId: string): string => {
  return `agent_session_messages_${sessionId}`;
};

/** 存储版本号 */
export const STORAGE_VERSION = '1.0';

/**
 * 全局通知「我已知晓」已关闭的标记（普通通知模式：关闭后刷新也不再显示）
 * @param noticeId 通知唯一 id，与 showGlobalNotice 传入的 id 一致
 */
export const getGlobalNoticeDismissedKey = (noticeId: string): string => {
  return `agent_global_notice_dismissed_${noticeId}`;
};

