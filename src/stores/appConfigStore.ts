import { createSignal } from 'solid-js';
import { createStore } from 'solid-js/store';
import type { ParameterResponse, UserInputFormItem, FileUploadConfig } from '../types/parameter';

// 应用参数配置
export const [appConfig, setAppConfig] = createStore<ParameterResponse | null>(null);

// 配置加载状态
export const [isConfigLoading, setIsConfigLoading] = createSignal(false);

// 配置加载错误
export const [configError, setConfigError] = createSignal<string | null>(null);

/**
 * 获取文本输入框的变量名（用于构建 inputs）
 */
export const getTextInputVariable = (): string | null => {
  if (!appConfig || !appConfig.user_input_form) return null;
  
  const formItem = appConfig.user_input_form.find(item => 
    item.paragraph || item['text-input']
  );
  
  if (formItem?.paragraph) {
    return formItem.paragraph.variable;
  }
  if (formItem?.['text-input']) {
    return formItem['text-input'].variable;
  }
  
  return null;
};

/**
 * 获取文件上传配置
 */
export const getFileUploadConfig = (): FileUploadConfig | null => {
  return appConfig?.file_upload || null;
};

/**
 * 检查文档上传是否启用
 * 从 user_input_form 中的 file 字段检查 allowed_file_types 是否包含 "document"
 */
export const isDocumentUploadEnabled = (): boolean => {
  if (!appConfig) return false;
  
  // 首先检查 user_input_form 中的 file 字段
  if (appConfig.user_input_form) {
    const fileItem = appConfig.user_input_form.find(item => item.file || item['file_upload']);
    if (fileItem?.file) {
      return fileItem.file.allowed_file_types?.includes('document') ?? false;
    }
    if (fileItem?.['file_upload']) {
      return fileItem['file_upload'].allowed_file_types?.includes('document') ?? false;
    }
  }
  
  // 兼容旧格式：检查 file_upload.document.enabled
  return appConfig?.file_upload?.document?.enabled ?? false;
};

/**
 * 获取文档上传数量限制
 */
export const getDocumentUploadLimit = (): number => {
  if (!appConfig) return 3;
  
  // 优先从 file_upload 顶层配置获取
  if (appConfig.file_upload?.number_limits) {
    return appConfig.file_upload.number_limits;
  }
  
  // 兼容旧格式：从 file_upload.document 获取
  if (appConfig.file_upload?.document?.number_limits) {
    return appConfig.file_upload.document.number_limits;
  }
  
  // 从 system_parameters 获取
  if (appConfig.system_parameters?.workflow_file_upload_limit) {
    return appConfig.system_parameters.workflow_file_upload_limit;
  }
  
  return 3; // 默认值
};

/**
 * 获取文档上传支持的传输方式
 */
export const getDocumentTransferMethods = (): ('remote_url' | 'local_file')[] => {
  if (!appConfig) return ['local_file', 'remote_url'];
  
  // 优先从 user_input_form 中的 file 字段获取
  if (appConfig.user_input_form) {
    const fileItem = appConfig.user_input_form.find(item => item.file || item['file_upload']);
    if (fileItem?.file?.allowed_file_upload_methods) {
      return fileItem.file.allowed_file_upload_methods;
    }
    if (fileItem?.['file_upload']?.allowed_file_upload_methods) {
      return fileItem['file_upload'].allowed_file_upload_methods;
    }
  }
  
  // 从 file_upload 顶层配置获取
  if (appConfig.file_upload?.allowed_file_upload_methods) {
    return appConfig.file_upload.allowed_file_upload_methods;
  }
  
  // 兼容旧格式：从 file_upload.document 获取
  if (appConfig.file_upload?.document?.transfer_methods) {
    return appConfig.file_upload.document.transfer_methods;
  }
  
  return ['local_file', 'remote_url']; // 默认值
};

/**
 * 获取文件变量名（从 user_input_form 中查找 file 类型）
 */
export const getFileVariableName = (): string | null => {
  if (!appConfig || !appConfig.user_input_form) return null;
  
  // 查找 file 类型的表单项（真实 API 使用 file 字段）
  const fileItem = appConfig.user_input_form.find(item => item.file || item['file_upload']);
  if (fileItem?.file) {
    return fileItem.file.variable;
  }
  if (fileItem?.['file_upload']) {
    return fileItem['file_upload'].variable;
  }
  
  return null;
};

