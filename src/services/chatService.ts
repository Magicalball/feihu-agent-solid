// 会话持久化服务
// 负责与服务端交互：上传、获取、删除、检查历史会话

import { getAgentApiUrl, getAuthHeaders } from './config';
import type { Message } from '../types/message';
import { getOrCreateUserId } from './userService';

/**
 * 服务端会话数据结构
 */
export interface ChatSession {
  agentId: string;
  userId: string;
  messages: Message[];
  updatedAt: number;
}

/**
 * 检查指定 Agent 是否存在历史会话
 * 返回: { exists: boolean, error?: string }
 */
export const checkHistoryExists = async (agentId: string): Promise<{ exists: boolean; error?: string }> => {
  const apiUrl = getAgentApiUrl();
  const userId = getOrCreateUserId();
  
  try {
    const response = await fetch(
      `${apiUrl}/chat/history/exists?userId=${encodeURIComponent(userId)}`,
      {
        method: 'GET',
        headers: getAuthHeaders(),
      }
    );
    
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({ message: '检查历史记录失败' }));
      return { exists: false, error: errorData.message || `HTTP ${response.status}` };
    }
    
    const data = await response.json();
    return { exists: data.exists === true };
  } catch (error) {
    console.error('检查历史会话出错:', error);
    return { exists: false, error: '获取历史记录失败，请检查网络连接' };
  }
};

/**
 * 获取历史会话消息
 */
export const fetchHistoryMessages = async (agentId: string): Promise<Message[]> => {
  const apiUrl = getAgentApiUrl();
  const userId = getOrCreateUserId();
  
  const response = await fetch(
    `${apiUrl}/chat/history?userId=${encodeURIComponent(userId)}`,
    {
      method: 'GET',
      headers: getAuthHeaders(),
    }
  );
  
  if (!response.ok) {
    const error = await response.json().catch(() => ({ message: '获取历史会话失败' }));
    throw new Error(error.message || `HTTP ${response.status}`);
  }
  
  const data = await response.json();
  return data.messages || [];
};

/**
 * 上传/同步会话到服务端
 */
export const syncChatSession = async (
  agentId: string,
  messages: Message[]
): Promise<void> => {
  const apiUrl = getAgentApiUrl();
  const userId = getOrCreateUserId();
  
  const response = await fetch(`${apiUrl}/chat/sync`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify({
      userId,
      messages,
    }),
  });
  
  if (!response.ok) {
    const error = await response.json().catch(() => ({ message: '同步会话失败' }));
    throw new Error(error.message || `HTTP ${response.status}`);
  }
};

/**
 * 删除服务端历史会话
 */
export const deleteHistorySession = async (agentId: string): Promise<void> => {
  const apiUrl = getAgentApiUrl();
  const userId = getOrCreateUserId();
  
  const response = await fetch(
    `${apiUrl}/chat/history?userId=${encodeURIComponent(userId)}`,
    {
      method: 'DELETE',
      headers: getAuthHeaders(),
    }
  );
  
  if (!response.ok) {
    const error = await response.json().catch(() => ({ message: '删除历史会话失败' }));
    throw new Error(error.message || `HTTP ${response.status}`);
  }
};

