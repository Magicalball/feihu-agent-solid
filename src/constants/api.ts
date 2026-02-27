/**
 * API 基础地址：
 * - 开发：/api 走 Vite 代理，同源无 CORS。
 * - 部署：/api 与前端同源，
 * 若前后端不同域，构建时通过 VITE_API_BASE_URL 覆盖。
 */
export const DEFAULT_API_BASE_URL = '/api';

