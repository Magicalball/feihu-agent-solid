/**
 * 认证服务层：登录状态检测、登录/注册/登出/刷新，Token 与用户信息持久化。
 * 与《用户管理方案》及前端登录注册设计文档 4.2 / 4.3 一致。
 */
import { API_BASE_URL } from './config';
import {
  ACCESS_TOKEN_KEY,
  REFRESH_TOKEN_KEY,
  USER_PROFILE_KEY,
  HAS_STARTED_KEY,
} from '../constants/storage';
import type {
  UserProfile,
  LoginCredentials,
  RegisterPayload,
  ApiResponse,
  LoginResponseData,
  RefreshResponseData,
  LockedUntilData,
} from '../types/auth';

async function parseResponse<T>(res: Response): Promise<T> {
  const body = (await res.json().catch(() => ({}))) as ApiResponse<T>;
  if (body.code === 200 && body.data != null) {
    return body.data as T;
  }
  const err = new Error(body.message || '请求失败') as Error & {
    code?: number;
    data?: unknown;
  };
  err.code = body.code;
  err.data = body.data ?? undefined;
  throw err;
}

function getStoredAccessToken(): string | null {
  return localStorage.getItem(ACCESS_TOKEN_KEY);
}

function getStoredRefreshToken(): string | null {
  return localStorage.getItem(REFRESH_TOKEN_KEY);
}

export function getAccessToken(): string | null {
  return getStoredAccessToken();
}

export function getStoredProfile(): UserProfile | null {
  try {
    const raw = localStorage.getItem(USER_PROFILE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as UserProfile;
  } catch {
    return null;
  }
}

function setTokens(accessToken: string, refreshToken: string): void {
  localStorage.setItem(ACCESS_TOKEN_KEY, accessToken);
  localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
}

function setProfile(profile: UserProfile): void {
  localStorage.setItem(USER_PROFILE_KEY, JSON.stringify(profile));
}

export function clearAuthStorage(): void {
  localStorage.removeItem(ACCESS_TOKEN_KEY);
  localStorage.removeItem(REFRESH_TOKEN_KEY);
  localStorage.removeItem(USER_PROFILE_KEY);
}

export function setHasStarted(): void {
  localStorage.setItem(HAS_STARTED_KEY, '1');
}

export function hasStarted(): boolean {
  return localStorage.getItem(HAS_STARTED_KEY) === '1';
}

/**
 * 刷新 Token；成功则更新本地并返回 true，失败则清空本地并返回 false。
 */
export async function refreshToken(): Promise<boolean> {
  const refresh = getStoredRefreshToken();
  if (!refresh) {
    clearAuthStorage();
    return false;
  }
  try {
    const res = await fetch(`${API_BASE_URL}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken: refresh }),
    });
    const data = await parseResponse<RefreshResponseData>(res);
    setTokens(data.accessToken, data.refreshToken);
    return true;
  } catch {
    clearAuthStorage();
    return false;
  }
}

/**
 * 登录状态检测：读本地 Token，调 GET /api/user/profile；401 时尝试刷新再试。
 * 返回是否已登录及用户信息；未登录时已清空本地 Token。
 */
export async function checkAuth(): Promise<{
  loggedIn: boolean;
  user?: UserProfile;
}> {
  const access = getStoredAccessToken();
  if (!access) {
    return { loggedIn: false };
  }

  const tryProfile = async (token: string): Promise<UserProfile> => {
    const res = await fetch(`${API_BASE_URL}/user/profile`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.status === 401) {
      const refreshed = await refreshToken();
      if (refreshed) {
        const newToken = getStoredAccessToken();
        if (newToken) return tryProfile(newToken);
      }
      return Promise.reject(new Error('未登录'));
    }
    return parseResponse<UserProfile>(res);
  };

  try {
    const user = await tryProfile(access);
    setProfile(user);
    return { loggedIn: true, user };
  } catch {
    return { loggedIn: false };
  }
}

/**
 * 登录：成功后保存 Token 与用户信息，返回用户信息。
 * 401 用户名或密码错误；403 账户锁定（抛出的 error 上带 code、data.lockedUntil）。
 */
export async function login(credentials: LoginCredentials): Promise<UserProfile> {
  const res = await fetch(`${API_BASE_URL}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(credentials),
  });
  const data = await parseResponse<LoginResponseData>(res);
  setTokens(data.accessToken, data.refreshToken);
  setProfile(data.user);
  return data.user;
}

/**
 * 注册：仅调用接口，不写入 Token。
 */
export async function register(payload: RegisterPayload): Promise<void> {
  const res = await fetch(`${API_BASE_URL}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  await parseResponse<{ userId: number; username: string; email: string }>(res);
}

/**
 * 登出：调用 POST /api/auth/logout 使 refreshToken 失效，并清空本地。
 */
export async function logout(): Promise<void> {
  const access = getStoredAccessToken();
  try {
    if (access) {
      await fetch(`${API_BASE_URL}/auth/logout`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${access}` },
      });
    }
  } finally {
    clearAuthStorage();
  }
}

/** 是否已登录（仅看本地是否有 Access Token，不发起请求） */
export function isLoggedIn(): boolean {
  return !!getStoredAccessToken();
}

/** 密码策略校验：最少 8 位、非纯数字、不能与用户名相同（与后端一致，用于前端提前提示） */
export function validatePassword(password: string, username: string): string | null {
  if (password.length < 8) return '密码至少 8 位';
  if (/^\d+$/.test(password)) return '密码不能为纯数字';
  if (password.toLowerCase() === username.toLowerCase()) return '密码不能与用户名相同';
  return null;
}

export type { UserProfile, LoginCredentials, RegisterPayload, LockedUntilData };
