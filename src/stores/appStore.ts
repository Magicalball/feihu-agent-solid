import { createSignal } from 'solid-js';
import type { UserProfile } from '../types/auth';
import { getStoredProfile } from '../services/authService';

// 应用页面状态：含独立登录页（设计文档 3.1）
export type AppPage = 'welcome' | 'login' | 'chat' | 'admin';

export const [currentPage, setCurrentPage] = createSignal<AppPage>('welcome');

/** 当前用户信息（用于 UI 展示），与 authService 持久化同步 */
export const [userProfile, setUserProfile] = createSignal<UserProfile | null>(getStoredProfile());

/** 聊天页内是否处于文档检索视图（提升到 store，从管理后台返回时可恢复） */
export const [isDocumentSearchViewOpen, setDocumentSearchViewOpen] = createSignal(false);

/**
 * 登录后重定向路径（用于如 /admin 直链访问被拦截后，登录完成可回跳）
 * - null: 不需要重定向
 */
export const [postLoginRedirectPath, setPostLoginRedirectPath] = createSignal<string | null>(null);

export const consumePostLoginRedirectPath = (): string | null => {
  const p = postLoginRedirectPath();
  setPostLoginRedirectPath(null);
  return p;
};

// 切换到聊天页面
export const showChat = () => {
  setCurrentPage('chat');
};

// 切换到独立登录/注册页
export const showLogin = () => {
  setCurrentPage('login');
};

// 返回欢迎页面
export const showWelcome = () => {
  setCurrentPage('welcome');
};

// 进入管理后台页面（页面本身仍需校验权限）
export const showAdmin = () => {
  setCurrentPage('admin');
};

