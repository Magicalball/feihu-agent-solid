/**
 * 会话服务（登录模式）
 * 与后端 /api/conversations 交互，按当前用户隔离；仅纯函数，无状态。
 */
import { API_BASE_URL } from './config';
import { requestWithAuth } from './request';
import type { ApiResponse } from '../types/auth';
import type {
  ConversationItem,
  ConversationPageResult,
  CreateConversationRequest,
  UpdateConversationRequest,
} from '../types/session';

const CONVERSATIONS_URL = `${API_BASE_URL}/conversations`;

async function parseData<T>(res: Response): Promise<T> {
  const body = (await res.json().catch(() => ({}))) as ApiResponse<T>;
  if (body.code === 200 && body.data != null) {
    return body.data as T;
  }
  throw new Error(body.message || '请求失败');
}

/**
 * 分页获取当前用户的会话列表
 */
export async function fetchConversationsPage(
  page: number = 0,
  size: number = 20
): Promise<ConversationPageResult> {
  const url = `${CONVERSATIONS_URL}?page=${page}&size=${size}`;
  const res = await requestWithAuth(url, { method: 'GET' });
  return parseData<ConversationPageResult>(res);
}

/**
 * 创建会话
 */
export async function createConversation(
  body: CreateConversationRequest = {}
): Promise<ConversationItem> {
  const res = await requestWithAuth(CONVERSATIONS_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  return parseData<ConversationItem>(res);
}

/**
 * 获取会话详情
 */
export async function fetchConversationById(id: number): Promise<ConversationItem> {
  const res = await requestWithAuth(`${CONVERSATIONS_URL}/${id}`, { method: 'GET' });
  return parseData<ConversationItem>(res);
}

/**
 * 更新会话（如标题）
 */
export async function updateConversation(
  id: number,
  body: UpdateConversationRequest
): Promise<ConversationItem> {
  const res = await requestWithAuth(`${CONVERSATIONS_URL}/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  return parseData<ConversationItem>(res);
}

/**
 * 删除会话
 */
export async function deleteConversation(id: number): Promise<void> {
  const res = await requestWithAuth(`${CONVERSATIONS_URL}/${id}`, { method: 'DELETE' });
  if (res.status !== 200 && res.status !== 204) {
    const body = (await res.json().catch(() => ({}))) as ApiResponse<unknown>;
    throw new Error(body.message || '删除失败');
  }
}
