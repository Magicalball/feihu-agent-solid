import { DEFAULT_API_BASE_URL } from '../constants';
import { selectedAgent } from '../stores/agentStore';

const isDev = import.meta.env.DEV;
// 开发环境使用同源 /api 走 Vite 代理，避免跨域预检（OPTIONS）
const devApiBase = '/api';
export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ||
  (isDev ? devApiBase : DEFAULT_API_BASE_URL);

/**
 * 获取当前 Agent 的完整 API 基础路径
 * 结构: {API_BASE_URL}{agent.apiPath}
 */
export const getAgentApiUrl = (): string => {
  const agent = selectedAgent();
  if (!agent) {
    return API_BASE_URL;
  }
  return `${API_BASE_URL}${agent.apiPath}`;
};

export const getAuthHeaders = () => ({
  'Content-Type': 'application/json',
});

