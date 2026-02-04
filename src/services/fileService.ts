import { API_BASE_URL, getAuthHeaders } from './config';
import { getOrCreateUserId } from './userService';
import type { DocumentType } from '../types/workflow';

type UploadFileResponseLike = {
  id?: unknown;
  upload_file_id?: unknown;
  data?: unknown;
  file?: unknown;
};

function extractUploadedFileId(result: UploadFileResponseLike): string | null {
  // 官方文档：{ id: "..." }
  if (typeof result?.id === 'string' && result.id.trim()) return result.id;
  // 兼容：{ upload_file_id: "..." }
  if (typeof result?.upload_file_id === 'string' && result.upload_file_id.trim()) return result.upload_file_id;

  // 兼容：{ data: { id: "..." } } / { data: { upload_file_id: "..." } }
  const data = result?.data as any;
  if (data && typeof data === 'object') {
    if (typeof data.id === 'string' && data.id.trim()) return data.id;
    if (typeof data.upload_file_id === 'string' && data.upload_file_id.trim()) return data.upload_file_id;
  }

  // 兼容：{ file: { id: "..." } }
  const file = result?.file as any;
  if (file && typeof file === 'object') {
    if (typeof file.id === 'string' && file.id.trim()) return file.id;
  }

  return null;
}

// 上传文件
export const uploadFile = async (file: File): Promise<{ fileId: string; type: DocumentType }> => {
  const formData = new FormData();
  formData.append('file', file);
  
  // 添加 user 参数，必须和发送消息接口传入的 user 保持一致
  const userId = getOrCreateUserId();
  formData.append('user', userId);

  const response = await fetch(`${API_BASE_URL}/files/upload`, {
    method: 'POST',
    headers: {
      'Authorization': getAuthHeaders().Authorization,
      // 注意：multipart/form-data 不需要手动设置 Content-Type，浏览器会自动设置
    },
    body: formData,
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ message: '文件上传失败' }));
    throw new Error(error.message || '文件上传失败');
  }

  const result = await response.json();
  // 根据官方文档：后续请求使用 upload_file_id，这个值来自上传接口响应里的 id
  const fileId = extractUploadedFileId(result as UploadFileResponseLike);
  if (!fileId) {
    throw new Error(`文件上传成功但未返回文件ID（期望字段：id）。响应：${JSON.stringify(result)}`);
  }
  
  // 根据服务端返回的文件类型判断是否为文档类型
  // 检查 extension 或 mime_type 字段，判断是否为图片类型
  const extension = result.extension as string | undefined;
  const mimeType = result.mime_type as string | undefined;
  
  // 判断是否为图片类型（不允许上传）
  const isImageType = 
    (extension && ['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp', 'svg'].includes(extension.toLowerCase())) ||
    (mimeType && mimeType.startsWith('image/'));
  
  if (isImageType) {
    throw new Error('仅支持上传文档类型文件，不支持图片类型');
  }
  
  // 文档类型统一返回 'document'
  const type: DocumentType = 'document';
  
  return { fileId, type };
};

// 验证 URL 格式
export const isValidUrl = (url: string): boolean => {
  try {
    new URL(url);
    return true;
  } catch {
    return false;
  }
};

