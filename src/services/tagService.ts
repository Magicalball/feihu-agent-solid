/**
 * 知识库标签接口：GET/POST/PATCH/DELETE /api/knowledge/tags
 */
import { API_BASE_URL } from './config';
import { requestWithAuth } from './request';
import type { TagItem } from '../types/knowledgeTag';

const TAGS_URL = `${API_BASE_URL}/knowledge/tags`;

async function parseJsonResponse<T>(res: Response): Promise<T> {
  const body = await res.json().catch(() => ({})) as { code: number; message?: string; data?: T };
  if (res.ok && body.code === 200 && body.data !== undefined) {
    return body.data as T;
  }
  throw new Error(body.message || `请求失败 ${res.status}`);
}

/** 获取标签列表 */
export async function fetchTags(): Promise<TagItem[]> {
  const res = await requestWithAuth(TAGS_URL);
  return parseJsonResponse<TagItem[]>(res);
}

/** 创建标签 */
export async function createTag(name: string): Promise<TagItem> {
  const res = await requestWithAuth(TAGS_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: name.trim() }),
  });
  return parseJsonResponse<TagItem>(res);
}

/** 重命名标签 PATCH /api/knowledge/tags/{id}，Body: { name } */
export async function renameTag(id: number, name: string): Promise<TagItem> {
  const res = await requestWithAuth(`${TAGS_URL}/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: name.trim() }),
  });
  return parseJsonResponse<TagItem>(res);
}

/** 删除标签；isDefault 的标签后端会返回 400 */
export async function deleteTag(id: number): Promise<void> {
  const res = await requestWithAuth(`${TAGS_URL}/${id}`, { method: 'DELETE' });
  const body = await res.json().catch(() => ({})) as { code: number; message?: string };
  if (!res.ok) throw new Error(body.message || `删除失败 ${res.status}`);
}
