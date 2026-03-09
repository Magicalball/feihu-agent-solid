import { showToast } from '../stores/toastStore';
import { consumePostLoginRedirectPath, setPostLoginRedirectPath, setUserProfile, showAdmin, showChat, showLogin, userProfile } from '../stores/appStore';
import { checkAuth, getAccessToken } from './authService';
import { TOAST_ADMIN_FORBIDDEN } from '../constants/copy';
import { pushPath, replacePath } from './navigation';
import { POST_LOGIN_NOTICE } from '../constants/globalNotice';
import { showGlobalNotice } from '../stores/globalNoticeStore';

const ADMIN_ROLE = 'ADMIN';
const ADMIN_PATH = '/admin' as const;
const HOME_PATH = '/' as const;

function isAdminRoles(roles: string[] | undefined | null): boolean {
  return Array.isArray(roles) && roles.includes(ADMIN_ROLE);
}

export function getAdminPath(): typeof ADMIN_PATH {
  return ADMIN_PATH;
}

export async function ensureAdminAccess(from: 'user_action' | 'app_init'): Promise<void> {
  const token = getAccessToken();
  if (!token) {
    setPostLoginRedirectPath(ADMIN_PATH);
    showLogin();
    return;
  }

  const result = await checkAuth();
  if (!result.loggedIn || !result.user) {
    setUserProfile(null);
    setPostLoginRedirectPath(ADMIN_PATH);
    showLogin();
    return;
  }

  setUserProfile(result.user);
  if (isAdminRoles(result.user.roles)) {
    showAdmin();
    if (POST_LOGIN_NOTICE?.mode === 'urgent') {
      showGlobalNotice(POST_LOGIN_NOTICE);
    }
    return;
  }

  showToast(TOAST_ADMIN_FORBIDDEN, 'warning', 2500);
  replacePath(HOME_PATH);
  showChat();
  if (from === 'user_action') {
    // 用户主动点击进入时，立刻反馈并回站点即可
    return;
  }
}

/**
 * 用户点击「管理后台」入口：先切换 URL，随后强制校验登录 + 管理员角色。
 * - 未登录：停在登录页，postLoginRedirectPath=/admin
 * - 非管理员：Toast + 回到站点
 */
export async function goToAdmin(): Promise<void> {
  pushPath(ADMIN_PATH);
  await ensureAdminAccess('user_action');
}

/**
 * 登录成功后的回跳处理：
 * - 若 postLoginRedirectPath 为 /admin，则根据当前 profile.roles 判断是否允许进入
 * - 否则返回 false，调用方走默认 showChat()
 */
export function handlePostLoginRedirect(): boolean {
  const target = consumePostLoginRedirectPath();
  if (target !== ADMIN_PATH) return false;

  const p = userProfile();
  if (p && isAdminRoles(p.roles)) {
    replacePath(ADMIN_PATH);
    showAdmin();
    return true;
  }

  showToast(TOAST_ADMIN_FORBIDDEN, 'warning', 2500);
  replacePath(HOME_PATH);
  showChat();
  return true;
}

