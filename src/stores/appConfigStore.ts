import { createSignal } from 'solid-js';
import { createStore } from 'solid-js/store';
import type { ParameterResponse, FileUploadConfig } from '../types/parameter';

// 应用参数配置状态包装类型
interface AppConfigState {
  data: ParameterResponse | null;
}

// 应用参数配置（内部 store）
const [appConfigState, setAppConfigState] = createStore<AppConfigState>({ data: null });

// 获取当前配置（响应式访问）
export const getAppConfig = () => appConfigState.data;

// 设置配置
export const setAppConfig = (config: ParameterResponse | null) => setAppConfigState('data', config);

// 配置加载状态
export const [isConfigLoading, setIsConfigLoading] = createSignal(false);

// 配置加载错误
export const [configError, setConfigError] = createSignal<string | null>(null);

/**
 * 获取文本输入框的变量名（用于构建 inputs）
 * 根据 type 字段严格判断：paragraph 或 text-input 类型
 */
export const getTextInputVariable = (): string | null => {
  const config = getAppConfig();
  if (!config || !config.user_input_form) return null;
  
  // 查找 paragraph 类型（验证 type 字段）
  const paragraphItem = config.user_input_form.find(item => 
    item.paragraph && item.paragraph.type === 'paragraph'
  );
  if (paragraphItem?.paragraph) {
    return paragraphItem.paragraph.variable;
  }
  
  // 查找 text-input 类型（验证 type 字段）
  const textInputItem = config.user_input_form.find(item => 
    item['text-input'] && item['text-input'].type === 'text-input'
  );
  if (textInputItem?.['text-input']) {
    return textInputItem['text-input'].variable;
  }
  
  return null;
};

/**
 * 获取文件上传配置
 */
export const getFileUploadConfig = (): FileUploadConfig | null => {
  const config = getAppConfig();
  return config?.file_upload || null;
};

/**
 * 检查文档上传是否启用
 * 从 user_input_form 中的 file 字段检查 allowed_file_types 是否包含 "document"
 */
export const isDocumentUploadEnabled = (): boolean => {
  const config = getAppConfig();
  if (!config) return false;
  
  // 首先检查 user_input_form 中的 file 字段
  if (config.user_input_form) {
    const fileItem = config.user_input_form.find(item => item.file || item['file_upload']);
    if (fileItem?.file) {
      return fileItem.file.allowed_file_types?.includes('document') ?? false;
    }
    if (fileItem?.['file_upload']) {
      return fileItem['file_upload'].allowed_file_types?.includes('document') ?? false;
    }
  }
  
  // 兼容旧格式：检查 file_upload.document.enabled
  return config?.file_upload?.document?.enabled ?? false;
};

/**
 * 获取文档上传数量限制
 */
export const getDocumentUploadLimit = (): number => {
  const config = getAppConfig();
  if (!config) return 3;
  
  // 优先从 file_upload 顶层配置获取
  if (config.file_upload?.number_limits) {
    return config.file_upload.number_limits;
  }
  
  // 兼容旧格式：从 file_upload.document 获取
  if (config.file_upload?.document?.number_limits) {
    return config.file_upload.document.number_limits;
  }
  
  // 从 system_parameters 获取
  if (config.system_parameters?.workflow_file_upload_limit) {
    return config.system_parameters.workflow_file_upload_limit;
  }
  
  return 3; // 默认值
};

/**
 * 获取文档上传支持的传输方式
 */
export const getDocumentTransferMethods = (): ('remote_url' | 'local_file')[] => {
  const config = getAppConfig();
  if (!config) return ['local_file', 'remote_url'];
  
  // 优先从 user_input_form 中的 file 字段获取
  if (config.user_input_form) {
    const fileItem = config.user_input_form.find(item => item.file || item['file_upload']);
    if (fileItem?.file?.allowed_file_upload_methods) {
      return fileItem.file.allowed_file_upload_methods;
    }
    if (fileItem?.['file_upload']?.allowed_file_upload_methods) {
      return fileItem['file_upload'].allowed_file_upload_methods;
    }
  }
  
  // 从 file_upload 顶层配置获取
  if (config.file_upload?.allowed_file_upload_methods) {
    return config.file_upload.allowed_file_upload_methods;
  }
  
  // 兼容旧格式：从 file_upload.document 获取
  if (config.file_upload?.document?.transfer_methods) {
    return config.file_upload.document.transfer_methods;
  }
  
  return ['local_file', 'remote_url']; // 默认值
};

/**
 * 获取文件变量名（从 user_input_form 中查找 file 类型）
 * 根据 type 字段严格判断：file 类型
 */
export const getFileVariableName = (): string | null => {
  const config = getAppConfig();
  if (!config || !config.user_input_form) return null;
  
  // 查找 file 类型的表单项（验证 type 字段为 "file"）
  const fileItem = config.user_input_form.find(item => 
    (item.file && item.file.type === 'file') || 
    (item['file_upload'] && item['file_upload'].type === 'file')
  );
  
  // 由于 find 中已经验证了 type === 'file'，这里直接返回 variable
  if (fileItem?.file) {
    return fileItem.file.variable;
  }
  if (fileItem?.['file_upload']) {
    return fileItem['file_upload'].variable;
  }
  
  return null;
};

