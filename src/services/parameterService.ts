import { API_BASE_URL, getAuthHeaders } from './config';
import type { ParameterResponse, AppInfo } from '../types/parameter';

/**
 * 获取应用参数配置
 * 用于获取用户输入表单配置和文件上传配置
 */
export const fetchParameters = async (): Promise<ParameterResponse> => {
  const response = await fetch(`${API_BASE_URL}/parameters`, {
    method: 'GET',
    headers: getAuthHeaders(),
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ message: '获取参数配置失败' }));
    throw new Error(error.message || `HTTP ${response.status}`);
  }

  return await response.json();
};

/**
 * 获取应用基本信息
 */
export const fetchAppInfo = async (): Promise<AppInfo> => {
  const response = await fetch(`${API_BASE_URL}/info`, {
    method: 'GET',
    headers: getAuthHeaders(),
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ message: '获取应用信息失败' }));
    throw new Error(error.message || `HTTP ${response.status}`);
  }

  return await response.json();
};

