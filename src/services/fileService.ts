import { getAgentApiUrl } from './config';
import { getOrCreateUserId } from './userService';
import { isImageExtension, getFileTypeByExtension } from '../constants';
import type { FileType } from '../constants';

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
export const uploadFile = async (file: File): Promise<{ fileId: string; type: FileType }> => {
  const formData = new FormData();
  formData.append('file', file);
  
  // 添加 user 参数，必须和发送消息接口传入的 user 保持一致
  const userId = getOrCreateUserId();
  formData.append('user', userId);

  // Authorization 头由后端代理添加，前端不再需要
  // multipart/form-data 不需要手动设置 Content-Type，浏览器会自动设置
  // 文件上传走 agent 路径，后端根据 agent 使用对应的 API_KEY
  const response = await fetch(`${getAgentApiUrl()}/files/upload`, {
    method: 'POST',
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
  
  // 根据服务端返回的扩展名判断文件类型
  const extension = result.extension as string | undefined;
  
  // 判断是否为图片类型（当前项目不支持图片上传）
  if (extension && isImageExtension(extension)) {
    throw new Error('仅支持上传文档类型文件，不支持图片类型');
  }
  
  // 根据扩展名获取文件类型，默认为 document
  const type: FileType = extension ? getFileTypeByExtension(file.name) : 'document';
  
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

