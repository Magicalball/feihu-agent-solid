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

