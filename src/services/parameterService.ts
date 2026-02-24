import { API_BASE_URL, getAuthHeaders } from './config';
import type { ParameterResponse, AppInfo } from '../types/parameter';

/**
 * 获取指定 Agent 的参数配置
 * 每个 Agent 对应独立的 Dify 应用，拥有不同的 user_input_form 配置
 * @param agentApiPath Agent 的 API 路径（如 '/agents/doc-review'）
 */
export const fetchAgentParameters = async (agentApiPath: string): Promise<ParameterResponse> => {
  const response = await fetch(`${API_BASE_URL}${agentApiPath}/parameters`, {
    method: 'GET',
    headers: getAuthHeaders(),
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ message: '获取参数配置失败' }));
    throw new Error(error.message || `HTTP ${response.status}`);
  }

  const body = await response.json();
  // 后端返回 { code, message, data }，实际配置在 data 中
  if (body != null && typeof (body as { data?: unknown }).data !== 'undefined') {
    return (body as { data: ParameterResponse }).data;
  }
  return body as ParameterResponse;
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

