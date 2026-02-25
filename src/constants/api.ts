/**
 * API 基础地址，与后端 CORS 配置对应：
 * - 开发：/api 走 Vite 代理（3000 → 2233），同源无 CORS；若直连后端需后端 CORS_ORIGIN=http://localhost:3000
 * - 部署：前端 https://winlocal.magicalballs.top → 请求 https://winserver.magicalballs.top/api，后端 allowed-origins 已包含 winlocal
 * 请求仅使用 Content-Type、Authorization，与后端 allowed-headers 一致；未使用 credentials。
 */
export const DEFAULT_API_BASE_URL = import.meta.env.PROD
  ? 'https://winserver.magicalballs.top/api'
  : '/api';

