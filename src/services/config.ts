// API 配置

export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://192.168.12.153/v1';
export const API_KEY = import.meta.env.VITE_API_KEY || '';

export const getAuthHeaders = () => ({
  'Authorization': `Bearer ${API_KEY}`,
  'Content-Type': 'application/json',
});

