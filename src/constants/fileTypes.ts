// 文件类型常量

/**
 * 文件类型枚举
 * - document: 文档类型
 * - image: 图片类型
 * - audio: 音频类型
 * - video: 视频类型
 * - custom: 其他文件类型
 */
export type FileType = 'document' | 'image' | 'audio' | 'video' | 'custom';

/**
 * 文档类型支持的扩展名
 */
export const DOCUMENT_EXTENSIONS = [
  'txt', 'md', 'markdown', 'pdf', 'html',
  'xlsx', 'xls', 'docx', 'csv',
  'eml', 'msg', 'pptx', 'ppt', 'xml', 'epub',
] as const;

/**
 * 图片类型支持的扩展名
 */
export const IMAGE_EXTENSIONS = [
  'jpg', 'jpeg', 'png', 'gif', 'webp', 'svg',
] as const;

/**
 * 音频类型支持的扩展名
 */
export const AUDIO_EXTENSIONS = [
  'mp3', 'm4a', 'wav', 'webm', 'amr',
] as const;

/**
 * 视频类型支持的扩展名
 */
export const VIDEO_EXTENSIONS = [
  'mp4', 'mov', 'mpeg', 'mpga',
] as const;

/**
 * 根据文件扩展名获取文件类型
 */
export const getFileTypeByExtension = (filename: string): FileType => {
  const ext = filename.split('.').pop()?.toLowerCase() || '';

  if (DOCUMENT_EXTENSIONS.includes(ext as typeof DOCUMENT_EXTENSIONS[number])) {
    return 'document';
  }
  if (IMAGE_EXTENSIONS.includes(ext as typeof IMAGE_EXTENSIONS[number])) {
    return 'image';
  }
  if (AUDIO_EXTENSIONS.includes(ext as typeof AUDIO_EXTENSIONS[number])) {
    return 'audio';
  }
  if (VIDEO_EXTENSIONS.includes(ext as typeof VIDEO_EXTENSIONS[number])) {
    return 'video';
  }

  return 'custom';
};

/**
 * 检查扩展名是否为图片类型
 */
export const isImageExtension = (ext: string): boolean => {
  return IMAGE_EXTENSIONS.includes(ext.toLowerCase() as typeof IMAGE_EXTENSIONS[number]);
};

