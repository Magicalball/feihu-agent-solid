import { createSignal } from 'solid-js';
import type { FileInput, DocumentType } from '../types/workflow';
import { getDocumentTypeFromExtension } from '../utils/fileType';

// 当前上传的文件列表（使用数组 signal）
const [uploadedFilesList, setUploadedFilesList] = createSignal<FileInput[]>([]);

// 导出为只读 signal
export const uploadedFiles = uploadedFilesList;

// 添加文件（通过 URL）
export const addFileByUrl = (url: string, type?: DocumentType) => {
  // 如果没有提供类型，尝试从 URL 推断
  const fileType = type || getDocumentTypeFromExtension(url);
  
  const newFile: FileInput = {
    type: fileType,
    transfer_method: 'remote_url',
    remote_url: url,
  };
  // 使用函数式更新，符合 Solid 的响应式模式
  setUploadedFilesList(prev => [...prev, newFile]);
};

// 添加文件（通过本地文件 ID）
export const addFileById = (fileId: string, type: DocumentType) => {
  const newFile: FileInput = {
    type,
    transfer_method: 'local_file',
    upload_file_id: fileId,
  };
  // 使用函数式更新
  setUploadedFilesList(prev => [...prev, newFile]);
};

// 清空文件列表
export const clearFiles = () => {
  setUploadedFilesList([]);
};

