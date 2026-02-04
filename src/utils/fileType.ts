import type { DocumentType } from '../types/workflow';

// 根据文件扩展名推断文件大类（文档返回 'document'，图片返回 'image'）
export const getDocumentTypeFromExtension = (filename: string): DocumentType => {
  const ext = filename.split('.').pop()?.toLowerCase();
  
  // 图片类型
  if (['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp', 'svg'].includes(ext || '')) {
    return 'image';
  }
  
  // 其他都视为文档类型
  return 'document';
}

// 根据 MIME 类型推断文件大类（文档返回 'document'，图片返回 'image'）
export const getDocumentTypeFromMime = (mimeType: string): DocumentType | null => {
  if (!mimeType) return null;
  
  // 图片类型
  if (mimeType.startsWith('image/')) {
    return 'image';
  }
  
  // 其他都视为文档类型
  return 'document';
};

