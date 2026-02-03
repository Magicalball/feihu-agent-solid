import { API_BASE_URL, getAuthHeaders } from './config';
import { getDocumentTypeFromMime, getDocumentTypeFromExtension } from '../utils/fileType';
import { getOrCreateUserId } from './userService';
import type { DocumentType } from '../types/workflow';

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
  // 根据 API 文档，返回的字段是 id，不是 upload_file_id
  const fileId = result.id;
  
  // 推断文件类型
  const type = getDocumentTypeFromMime(file.type) || getDocumentTypeFromExtension(file.name);
  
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

