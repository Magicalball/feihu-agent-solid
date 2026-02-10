// 存储键名常量（localStorage / sessionStorage）

// 用户 ID 存储键名
export const USER_ID_KEY = 'agent_user_id';

// 会话相关存储键名
/** 会话列表存储键名 */
export const SESSIONS_STORAGE_KEY = 'agent_sessions';

/**
 * 获取会话消息存储键名
 * @param sessionId 会话 ID
 * @returns 存储键名
 */
export const getSessionMessagesKey = (sessionId: string): string => {
  return `agent_session_messages_${sessionId}`;
};

/** 存储版本号 */
export const STORAGE_VERSION = '1.0';

