/**
 * 知识库文档管理接口，对接《文件管理设计》10.2。
 * 需登录且管理员鉴权由后端保证。
 */
import { API_BASE_URL } from './config';
import { requestWithAuth } from './request';
import type { DocumentItem, DocumentPageResult } from '../types/knowledge';

const DOCUMENTS_URL = `${API_BASE_URL}/knowledge/documents`;

async function parseJsonResponse<T>(res: Response): Promise<T> {
  const body = await res.json().catch(() => ({})) as { code: number; message?: string; data?: T };
  if (res.ok && body.code === 200 && body.data !== undefined) {
    return body.data as T;
  }
  throw new Error(body.message || `请求失败 ${res.status}`);
}

/**
 * 分页列表（管理端/用户端）；支持 page、size 分段查询，后端 size 上限 500。
 */
export async function fetchDocumentPage(params: {
  page?: number;
  size?: number;
  source?: string;
  tagId?: number;
  status?: number;
  keyword?: string;
}): Promise<DocumentPageResult> {
  const search = new URLSearchParams();
  search.set('page', String(params.page ?? 0));
  search.set('size', String(params.size ?? 500));
  if (params.source != null && params.source !== '') search.set('source', params.source);
  if (params.tagId != null) search.set('tagId', String(params.tagId));
  if (params.status != null) search.set('status', String(params.status));
  if (params.keyword != null && params.keyword !== '') search.set('keyword', params.keyword);

  const res = await requestWithAuth(`${DOCUMENTS_URL}?${search.toString()}`);
  const data = await parseJsonResponse<DocumentPageResult>(res);
  if (data.list.length && data.list[0].updatedAt) {
    data.list.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  }
  return data;
}

/**
 * 创建文档（上传到存储后拿 URL 再调用此接口）。
 */
export async function createDocument(payload: {
  title: string;
  source?: string;
  tagId?: number;
  content?: string;
  bucket?: string;
  objectKey?: string;
  fileName?: string;
  fileSize?: number;
  fileContentType?: string;
  status?: number;
}): Promise<DocumentItem> {
  const res = await requestWithAuth(DOCUMENTS_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return parseJsonResponse<DocumentItem>(res);
}

/**
 * 更新文档（如修改标签）。PUT /api/knowledge/documents/{id}，只传需改字段如 { tagId }。
 */
export async function updateDocument(
  documentId: number,
  payload: { tagId?: number }
): Promise<DocumentItem> {
  const res = await requestWithAuth(`${DOCUMENTS_URL}/${documentId}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return parseJsonResponse<DocumentItem>(res);
}

/**
 * 删除文档（仅删数据库记录，后端已处理 chunks 级联删除）。DELETE /api/knowledge/documents/{id}
 */
export async function deleteDocument(documentId: number): Promise<void> {
  const res = await requestWithAuth(`${DOCUMENTS_URL}/${documentId}`, { method: 'DELETE' });
  const body = await res.json().catch(() => ({})) as { code: number; message?: string };
  if (res.ok && body.code === 200) return;
  throw new Error(body.message || `删除失败 ${res.status}`);
}

/**
 * 从 Content-Disposition 头解析文件名（如 attachment; filename="xxx.docx" 或 filename*=UTF-8''%E6%96%87.docx）
 */
function parseDownloadFilename(header: string | null): string | undefined {
  if (!header) return undefined;
  const utf8 = header.match(/filename\*=UTF-8''([^;\s]+)/i);
  if (utf8?.[1]) return decodeURIComponent(utf8[1]);
  const quoted = header.match(/filename="([^"]*)"/i);
  if (quoted?.[1]) return quoted[1];
  const unquoted = header.match(/filename=([^;\s]+)/i);
  if (unquoted?.[1]) return unquoted[1].replace(/^["']|["']$/g, '');
  return undefined;
}

/**
 * 下载：后端流式转发（200 + 文件流，Content-Disposition: attachment）。带 Token 请求，拿到 blob 后触发浏览器下载。
 */
export async function openDocumentDownload(documentId: number): Promise<void> {
  const url = `${DOCUMENTS_URL}/${documentId}/download`;
  const res = await requestWithAuth(url);
  if (!res.ok) throw new Error('下载失败');
  const blob = await res.blob();
  const disposition = res.headers.get('Content-Disposition');
  const filename = parseDownloadFilename(disposition) ?? `document-${documentId}`;
  const objectUrl = URL.createObjectURL(blob);
  try {
    const a = document.createElement('a');
    a.href = objectUrl;
    a.download = filename;
    a.rel = 'noopener';
    a.click();
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/** 单次上传接口返回的单个文件信息（后端统一返回 data 数组） */
export interface UploadDocumentResultItem {
  bucket: string;
  objectKey: string;
  fileName?: string;
  size?: number;
  contentType?: string;
}

/**
 * 上传一个或多个文件到后端（后端写入 MinIO），返回数组，每项供创建文档使用。
 * 请求：POST multipart/form-data，多个 file part；响应：data 为数组（单文件也为 [item]）。
 */
export async function uploadDocumentFiles(files: File[]): Promise<UploadDocumentResultItem[]> {
  if (files.length === 0) return [];
  const formData = new FormData();
  for (const file of files) {
    formData.append('file', file);
  }
  const res = await requestWithAuth(`${API_BASE_URL}/knowledge/documents/upload`, {
    method: 'POST',
    body: formData,
  });
  const body = (await res.json().catch(() => ({}))) as {
    code: number;
    message?: string;
    data?: UploadDocumentResultItem | UploadDocumentResultItem[];
  };
  if (!res.ok || body.code !== 200) {
    throw new Error(body.message || `上传失败 ${res.status}`);
  }
  const data = body.data;
  const list = Array.isArray(data) ? data : data != null ? [data] : [];
  for (const item of list) {
    if (!item?.bucket || !item?.objectKey) {
      throw new Error(body.message || '上传返回数据不完整');
    }
  }
  return list;
}

/**
 * 上传单个文件（兼容调用方）。实际请求一次，后端返回 data 数组，取 data[0]。
 */
export async function uploadDocumentFile(file: File): Promise<UploadDocumentResultItem> {
  const list = await uploadDocumentFiles([file]);
  const item = list[0];
  if (!item) throw new Error('上传失败');
  return item;
}
