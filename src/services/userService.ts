// 用户 ID 管理服务

import { USER_ID_KEY } from '../constants';

/**
 * 获取或创建用户 ID
 * 用户 ID 存储在 localStorage 中，确保文件上传和消息发送使用相同的 user
 */
export const getOrCreateUserId = (): string => {
  let userId = localStorage.getItem(USER_ID_KEY);
  if (!userId) {
    // 生成唯一用户 ID
    userId = `user-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    localStorage.setItem(USER_ID_KEY, userId);
  }
  return userId;
};

/**
 * 清除用户 ID（用于测试或登出）
 */
export const clearUserId = (): void => {
  localStorage.removeItem(USER_ID_KEY);
};

