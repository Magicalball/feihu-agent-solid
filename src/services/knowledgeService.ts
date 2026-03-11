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
 * 分页列表（管理端）；前端一次取较多条数做「不分页」展示，再按 updatedAt 降序。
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

/**
 * 上传文件到后端（后端写入 MinIO），返回 bucket + objectKey 等信息供创建文档使用。
 */
export async function uploadDocumentFile(file: File): Promise<{
  bucket: string;
  objectKey: string;
  fileName?: string;
  size?: number;
  contentType?: string;
}> {
  const formData = new FormData();
  formData.append('file', file);
  const res = await requestWithAuth(`${API_BASE_URL}/knowledge/documents/upload`, {
    method: 'POST',
    body: formData,
  });
  const body = (await res.json().catch(() => ({}))) as {
    code: number;
    message?: string;
    data?: { bucket: string; objectKey: string; fileName?: string; size?: number; contentType?: string };
  };
  if (res.ok && body.code === 200 && body.data?.bucket && body.data?.objectKey) {
    return body.data;
  }
  throw new Error(body.message || `上传失败 ${res.status}`);
}
