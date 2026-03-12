/**
 * 带认证的请求封装：自动附加 Authorization: Bearer，401 时尝试刷新 Token 并重试，
 * 刷新失败则清空本地、提示「登录已失效」并跳转登录页。与设计文档 4.3 一致。
 */
import { getAccessToken, refreshToken, clearAuthStorage } from './authService';
import { showLogin } from '../stores/appStore';
import { showToast } from '../stores/toastStore';
import { TOAST_LOGIN_EXPIRED } from '../constants/copy';

export type RequestWithAuthOptions = RequestInit & {
  /** 为 false 时不附加 Authorization，也不处理 401（用于无需认证的请求） */
  skipAuth?: boolean;
};

async function doFetch(url: string, options: RequestWithAuthOptions): Promise<Response> {
  const { skipAuth, ...init } = options;
  const headers = new Headers(init.headers);
  if (!skipAuth) {
    const token = getAccessToken();
    if (token) headers.set('Authorization', `Bearer ${token}`);
  }
  return fetch(url, { ...init, headers });
}

/**
 * 带认证的 fetch：自动加 Bearer；401 时尝试 refresh 后重试一次，失败则清 Token 并 showLogin()。
 */
export async function requestWithAuth(
  url: string,
  options: RequestWithAuthOptions = {}
): Promise<Response> {
  const res = await doFetch(url, options);
  if (res.status !== 401 || options.skipAuth) return res;

  const refreshed = await refreshToken();
  if (!refreshed) {
    clearAuthStorage();
    showToast(TOAST_LOGIN_EXPIRED, 'warning', 3000);
    showLogin();
    return res;
  }
  return doFetch(url, options);
}
