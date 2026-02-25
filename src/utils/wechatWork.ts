/**
 * 企业微信环境检测与 OAuth 回调参数解析。
 * 用于在登录页判断是否走企业微信鉴权分支。
 */

import { API_BASE_URL } from '../services/config';

/** 企业微信内置浏览器 UA 通常包含该标识（与普通微信 MicroMessenger 可区分） */
const WXWORK_UA_MARKERS = ['wxwork', 'WxWork'];

/**
 * 是否在企业微信内打开（根据 User-Agent）
 */
export function isFromWechatWork(): boolean {
  if (typeof navigator === 'undefined' || !navigator.userAgent) return false;
  const ua = navigator.userAgent;
  return WXWORK_UA_MARKERS.some((marker) => ua.includes(marker));
}

/**
 * 从当前 URL 解析企业微信 OAuth 回调的 code（query 参数名与后端约定一致，一般为 code）
 */
export function getWechatWorkCodeFromUrl(): string | null {
  if (typeof window === 'undefined' || !window.location.search) return null;
  const params = new URLSearchParams(window.location.search);
  const code = params.get('code');
  return code && code.trim() ? code.trim() : null;
}

/** 企业微信授权入口路径（与后端约定），相对 API 基地址 */
const WECHAT_WORK_AUTH_PATH = '/auth/wechat-work/authorize';

/** sessionStorage 键：用户在企业微信内主动退出登录后，本会话内不再自动跳转企业微信授权，而是展示「企业微信登录 / 使用账号登录」选择 */
const WECHAT_WORK_LOGGED_OUT_KEY = 'agent_wechat_work_logged_out';

/** 标记本会话内用户已主动退出（企业微信环境下登出后调用） */
export function setWechatWorkLoggedOutFlag(): void {
  try {
    if (typeof sessionStorage !== 'undefined') sessionStorage.setItem(WECHAT_WORK_LOGGED_OUT_KEY, '1');
  } catch {
    // ignore
  }
}

/** 清除「已主动退出」标记（登录成功后调用，以便下次进入可正常自动企业微信登录） */
export function clearWechatWorkLoggedOutFlag(): void {
  try {
    if (typeof sessionStorage !== 'undefined') sessionStorage.removeItem(WECHAT_WORK_LOGGED_OUT_KEY);
  } catch {
    // ignore
  }
}

/** 是否本会话内用户曾主动退出（在企业微信内登出后为 true，直至再次登录或关 tab） */
export function isWechatWorkLoggedOut(): boolean {
  try {
    return typeof sessionStorage !== 'undefined' && sessionStorage.getItem(WECHAT_WORK_LOGGED_OUT_KEY) === '1';
  } catch {
    return false;
  }
}

/**
 * 企业微信授权跳转 URL（对接文档二）：
 * GET /api/auth/wechat-work/authorize?redirect_uri=xxx&state=xxx
 * redirect_uri 为授权后企业微信回调的前端登录页完整 URL（须 URL 编码）；
 * state 可选，防 CSRF，回调时原样带回。
 */
export function getWechatWorkAuthUrl(): string {
  const base = `${API_BASE_URL}${WECHAT_WORK_AUTH_PATH}`;
  if (typeof window === 'undefined') return base;
  const redirectUri = window.location.origin + (window.location.pathname || '/');
  const params = new URLSearchParams({
    redirect_uri: redirectUri,
    state: 'wxwork',
  });
  return `${base}?${params.toString()}`;
}
