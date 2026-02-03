import type { DocumentType } from '../types/workflow';

// 根据文件扩展名推断文档类型
export const getDocumentTypeFromExtension = (filename: string): DocumentType => {
  const ext = filename.split('.').pop()?.toUpperCase();
  
  switch (ext) {
    case 'TXT':
      return 'TXT';
    case 'MD':
    case 'MARKDOWN':
      return 'MD';
    case 'PDF':
      return 'PDF';
    case 'HTML':
    case 'HTM':
      return 'HTML';
    case 'XLSX':
      return 'XLSX';
    case 'XLS':
      return 'XLS';
    case 'DOCX':
      return 'DOCX';
    case 'CSV':
      return 'CSV';
    case 'EML':
      return 'EML';
    case 'MSG':
      return 'MSG';
    case 'PPTX':
      return 'PPTX';
    case 'PPT':
      return 'PPT';
    case 'XML':
      return 'XML';
    case 'EPUB':
      return 'EPUB';
    default:
      // 默认返回 TXT，实际应该根据文件内容或 MIME 类型判断
      return 'TXT';
  }
};

// 根据 MIME 类型推断文档类型
export const getDocumentTypeFromMime = (mimeType: string): DocumentType => {
  const mimeMap: Record<string, DocumentType> = {
    'text/plain': 'TXT',
    'text/markdown': 'MD',
    'application/pdf': 'PDF',
    'text/html': 'HTML',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'XLSX',
    'application/vnd.ms-excel': 'XLS',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'DOCX',
    'text/csv': 'CSV',
    'message/rfc822': 'EML',
    'application/vnd.ms-outlook': 'MSG',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation': 'PPTX',
    'application/vnd.ms-powerpoint': 'PPT',
    'application/xml': 'XML',
    'application/epub+zip': 'EPUB',
  };
  
  return mimeMap[mimeType] || 'TXT';
};

