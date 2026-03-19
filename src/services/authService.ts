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
import { isFromWechatWork, setWechatWorkLoggedOutFlag } from '../utils/wechatWork';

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

/**
 * 仅本地更新显示名称（nickname），不请求后端；用于设置页「账户」修改名称。
 * 若后端提供 PATCH /api/user/profile，可在此处改为请求后 setProfile(updated)。
 */
export function updateNicknameLocal(nickname: string): UserProfile | null {
  const p = getStoredProfile();
  if (!p) return null;
  const next: UserProfile = { ...p, nickname };
  setProfile(next);
  return next;
}

export type UpdateProfilePayload = {
  nickname?: string;
  avatarUrl?: string;
};

/**
 * 远端更新用户资料（PUT /api/user/profile）。
 * - 需要 Authorization: Bearer
 * - 401 时尝试 refresh 后重试一次
 * - 成功后写回本地 profile（localStorage）
 */
export async function updateProfileRemote(payload: UpdateProfilePayload): Promise<UserProfile> {
  const access = getStoredAccessToken();
  if (!access) throw new Error('未登录');

  const doUpdate = async (token: string): Promise<UserProfile> => {
    const res = await fetch(`${API_BASE_URL}/user/profile`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });

    if (res.status === 401) {
      const err = new Error('未登录') as Error & { status?: number };
      err.status = 401;
      throw err;
    }
    return parseResponse<UserProfile>(res);
  };

  try {
    const updated = await doUpdate(access);
    setProfile(updated);
    return updated;
  } catch (e) {
    const err = e as (Error & { status?: number; code?: number }) | undefined;
    const isUnauthorized = err?.status === 401 || err?.code === 401;
    if (!isUnauthorized) throw e;

    const refreshed = await refreshToken();
    if (!refreshed) throw new Error('未登录');
    const newToken = getStoredAccessToken();
    if (!newToken) throw new Error('未登录');

    const updated = await doUpdate(newToken);
    setProfile(updated);
    return updated;
  }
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
let refreshInFlight: Promise<boolean> | null = null;

const doRefreshToken = async (): Promise<boolean> => {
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
};

export async function refreshToken(): Promise<boolean> {
  if (refreshInFlight) return refreshInFlight;
  refreshInFlight = doRefreshToken().finally(() => {
    refreshInFlight = null;
  });
  return refreshInFlight;
}

/**
 * 登录状态检测：读本地 Token，调 GET /api/user/profile；401 时尝试刷新再试。
 * 返回是否已登录及用户信息；未登录时已清空本地 Token。
 */
export async function checkAuth(): Promise<{
  loggedIn: boolean;
  user?: UserProfile;
}> {
  let access = getStoredAccessToken();
  const hasRefresh = !!getStoredRefreshToken();
  if (!access && !hasRefresh) return { loggedIn: false };

  const tryProfile = async (token: string): Promise<UserProfile> => {
    const res = await fetch(`${API_BASE_URL}/user/profile`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.status === 401) {
      const err = new Error('未登录') as Error & { status?: number };
      err.status = 401;
      throw err;
    }
    return parseResponse<UserProfile>(res);
  };

  try {
    if (!access) {
      const refreshed = await refreshToken();
      if (!refreshed) return { loggedIn: false };
      access = getStoredAccessToken();
      if (!access) return { loggedIn: false };
    }

    const user = await tryProfile(access);
    setProfile(user);
    return { loggedIn: true, user };
  } catch (err) {
    const isUnauthorized = (err as (Error & { status?: number }) | undefined)?.status === 401;
    if (!isUnauthorized) {
      clearAuthStorage();
      return { loggedIn: false };
    }
    const refreshed = await refreshToken();
    if (!refreshed) return { loggedIn: false };
    const newToken = getStoredAccessToken();
    if (!newToken) return { loggedIn: false };
    try {
      const user = await tryProfile(newToken);
      setProfile(user);
      return { loggedIn: true, user };
    } catch {
      clearAuthStorage();
      return { loggedIn: false };
    }
  }
}

/**
 * 登录：成功后保存 Token 与用户信息，返回用户信息。
 * 请求体 { email, password }，仅支持邮箱登录。
 * 响应体统一 { code, message, data }，code 与 HTTP 状态一致：400 登录失败（如邮箱或密码错误），401 授权失败；403 账户锁定（抛出的 error 上带 code、data.lockedUntil）。前端根据 code 展示 message。
 */
export async function login(credentials: LoginCredentials): Promise<UserProfile> {
  const res = await fetch(`${API_BASE_URL}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: credentials.email.trim(), password: credentials.password }),
  });
  const data = await parseResponse<LoginResponseData>(res);
  setTokens(data.accessToken, data.refreshToken);
  const user: UserProfile = { ...data.user, mustChangePassword: data.mustChangePassword ?? data.user.mustChangePassword ?? false };
  setProfile(user);
  return user;
}

/**
 * 企业微信 code 换 token（对接文档一）：
 * POST /api/auth/wechat-work，body { code }，响应与普通登录一致（data.accessToken、refreshToken、user、mustChangePassword）。
 * 错误：400 参数无效、401 授权码无效/过期、403 非企业成员或账户锁定、409 已绑定其它账号、502/503 企业微信或配置异常；前端展示 body.message。
 */
export async function loginWithWechatWorkCode(code: string): Promise<UserProfile> {
  const res = await fetch(`${API_BASE_URL}/auth/wechat-work`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code }),
  });
  const data = await parseResponse<LoginResponseData>(res);
  setTokens(data.accessToken, data.refreshToken);
  const user: UserProfile = { ...data.user, mustChangePassword: data.mustChangePassword ?? data.user.mustChangePassword ?? false };
  setProfile(user);
  return user;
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
 * 后端要求请求体带 refreshToken，仅当本地存在 refreshToken 时才请求接口。
 * 企业微信内登出时设置「已主动退出」标记，以便登录页展示「企业微信登录 / 使用账号登录」选择而非自动跳转。
 */
export async function logout(): Promise<void> {
  const access = getStoredAccessToken();
  const refresh = getStoredRefreshToken();
  try {
    if (access && refresh) {
      await fetch(`${API_BASE_URL}/auth/logout`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${access}`,
        },
        body: JSON.stringify({ refreshToken: refresh }),
      });
    }
  } finally {
    clearAuthStorage();
    if (isFromWechatWork()) setWechatWorkLoggedOutFlag();
  }
}

/** 是否已登录（仅看本地是否有 Access Token，不发起请求） */
export function isLoggedIn(): boolean {
  return !!getStoredAccessToken();
}

/** 密码策略校验：6～20 位、不能与登录账号相同（identifier 登录时为邮箱，注册时为用户名） */
export function validatePassword(password: string, identifier: string): string | null {
  if (password.length < 6) return '密码至少 6 位';
  if (password.length > 20) return '密码最多 20 位';
  if (identifier && password.toLowerCase() === identifier.toLowerCase()) return '密码不能与登录账号相同';
  return null;
}

/**
 * 忘记密码：按邮箱重置为临时密码 111111，并标记登录后须修改密码。
 * Body: { email }。后端统一返回成功提示，不暴露邮箱是否存在。
 */
export async function forgotPassword(email: string): Promise<string> {
  const res = await fetch(`${API_BASE_URL}/auth/forgot-password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: email.trim() }),
  });
  const body = (await res.json().catch(() => ({}))) as ApiResponse<unknown>;
  if (res.ok && body.code === 200) {
    return body.message || '若该邮箱已注册，密码已重置，请使用该邮箱和临时密码 111111 登录，并在登录后按提示修改密码。';
  }
  throw new Error(body.message || '请求失败');
}

/**
 * 已登录用户修改密码。需 Authorization。成功后后端会清除 mustChangePassword 标志。
 */
export async function changePassword(oldPassword: string, newPassword: string): Promise<void> {
  const access = getStoredAccessToken();
  if (!access) throw new Error('未登录');
  const res = await fetch(`${API_BASE_URL}/user/change-password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${access}` },
    body: JSON.stringify({ oldPassword, newPassword }),
  });
  await parseResponse<unknown>(res);
  // 更新本地 profile，清除 mustChangePassword（避免刷新后仍提示）
  const profile = getStoredProfile();
  if (profile?.mustChangePassword) {
    setProfile({ ...profile, mustChangePassword: false });
  }
}

export type { UserProfile, LoginCredentials, RegisterPayload, LockedUntilData };
