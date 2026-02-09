import { createSignal } from 'solid-js';
import type { FileInput } from '../types/workflow';
import { getFileTypeByExtension } from '../constants';
import type { FileType } from '../constants';

// 当前上传的文件列表（使用数组 signal）
const [uploadedFilesList, setUploadedFilesList] = createSignal<FileInput[]>([]);

// 导出为只读 signal
export const uploadedFiles = uploadedFilesList;

// 添加文件（通过 URL）
export const addFileByUrl = (url: string, type?: FileType) => {
  // 如果没有提供类型，尝试从 URL 推断
  const fileType: FileType = type || getFileTypeByExtension(url);
  
  const newFile: FileInput = {
    type: fileType,
    transfer_method: 'remote_url',
    remote_url: url,
    display_name: url,
  };
  // 产品约定：仅保留最新的一个文件（上传一次覆盖一次）
  setUploadedFilesList([newFile]);
};

// 添加文件（通过本地文件 ID）
export const addFileById = (fileId: string, type: FileType, displayName?: string) => {
  const newFile: FileInput = {
    type,
    transfer_method: 'local_file',
    upload_file_id: fileId,
    display_name: displayName,
  };
  // 产品约定：仅保留最新的一个文件（上传一次覆盖一次）
  setUploadedFilesList([newFile]);
};

// 设置文件列表（用于发送失败时恢复等场景）
export const setUploadedFiles = (files: FileInput[]) => {
  setUploadedFilesList(files);
};

// 删除指定索引的文件
export const removeFileAt = (index: number) => {
  setUploadedFilesList(prev => prev.filter((_, i) => i !== index));
};

// 清空文件列表
export const clearFiles = () => {
  setUploadedFilesList([]);
};

// 正在上传的文件信息（用于显示上传状态）
const [uploadingFileInfo, setUploadingFileInfo] = createSignal<{ fileName: string } | null>(null);

// 导出为只读 signal
export const uploadingFile = uploadingFileInfo;

// 设置正在上传的文件信息
export const setUploadingFile = (fileName: string | null) => {
  setUploadingFileInfo(fileName ? { fileName } : null);
};

