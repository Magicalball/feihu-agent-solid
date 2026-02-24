/** 认证相关类型，与《用户管理方案》API 约定一致 */

export interface UserProfile {
  id: number;
  username: string;
  email: string;
  nickname?: string;
  avatarUrl?: string;
  roles: string[];
  permissions?: string[];
  lastLoginTime?: string;
  createdAt?: string;
  /** 是否须在登录后修改密码（如忘记密码重置后） */
  mustChangePassword?: boolean;
}

export interface LoginCredentials {
  username: string; // 支持用户名或邮箱
  password: string;
}

export interface RegisterPayload {
  username: string;
  email: string;
  password: string;
  nickname?: string;
}

export interface LoginResponseData {
  accessToken: string;
  refreshToken: string;
  tokenType: string;
  expiresIn: number;
  user: UserProfile;
  /** 是否须在登录后修改密码 */
  mustChangePassword?: boolean;
}

export interface RefreshResponseData {
  accessToken: string;
  refreshToken: string;
  tokenType: string;
  expiresIn: number;
}

export interface ApiResponse<T> {
  code: number;
  message: string;
  data: T | null;
}

/** 403 锁定时的 data 结构 */
export interface LockedUntilData {
  lockedUntil: string;
}
