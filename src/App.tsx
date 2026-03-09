import type { Component } from 'solid-js';
import { createSignal, onMount, Show } from 'solid-js';
import { currentPage, setCurrentPage, setUserProfile, showLogin } from './stores/appStore';
import WelcomeScreen from './components/WelcomeScreen';
import ChatScreen from './components/ChatScreen';
import LoginPage from './components/LoginPage';
import ToastContainer from './components/Toast';
import GlobalNoticeModal from './components/GlobalNoticeModal';
import ShareViewPage from './components/ShareViewPage';
import { getOrCreateUserId } from './services/userService';
import { hasStarted, getAccessToken, getStoredProfile, checkAuth, clearAuthStorage } from './services/authService';
import { isFromWechatWork, getWechatWorkCodeFromUrl } from './utils/wechatWork';
import AdminDashboardPage from './components/AdminDashboardPage';
import { ensureAdminAccess } from './services/adminAccess';
import { getShareTokenFromPath, getCurrentPath, isSharePath } from './services/navigation';
import { POST_LOGIN_NOTICE } from './constants/globalNotice';
import { showGlobalNotice } from './stores/globalNoticeStore';

const App: Component = () => {
  const [shareToken, setShareToken] = createSignal<string | null>(null);

  // 初始化：用户 ID；根据持久化决定是否跳过 welcome；有 token 时校验会话，无 token 且已走过 Start 视为游客（设计文档 6）
  onMount(() => {
    const path = getCurrentPath();
    if (isSharePath(path)) {
      setShareToken(getShareTokenFromPath(path));
      return;
    }
    if (path === '/admin') {
      // 避免停留在 welcome：有 token 则先进入 chat（后台校验），无 token 则进入 login
      if (getAccessToken()) {
        setCurrentPage('chat');
        setUserProfile(getStoredProfile());
      } else {
        setCurrentPage('login');
      }
      void ensureAdminAccess('app_init');
      return;
    }

    getOrCreateUserId();

    // 企业微信授权回调：URL 带 code 时先切到登录页，由 LoginPage 用 code 换 token 并进入聊天（否则会停在 welcome 且不渲染 LoginPage）
    if (isFromWechatWork() && getWechatWorkCodeFromUrl()) {
      setCurrentPage('login');
      return;
    }

    // 有 token 时直接进入聊天页，不闪 welcome；后台再校验，失败则切登录
    if (getAccessToken()) {
      setCurrentPage('chat');
      setUserProfile(getStoredProfile());
      checkAuth().then((result) => {
        if (!result.loggedIn) {
          clearAuthStorage();
          setUserProfile(null);
          showLogin();
        } else if (POST_LOGIN_NOTICE?.mode === 'urgent') {
          showGlobalNotice(POST_LOGIN_NOTICE);
        }
      });
      return;
    }
    if (hasStarted()) {
      setCurrentPage('chat');
      setUserProfile(null);
    }
  });

  return (
    <>
      <Show
        when={shareToken()}
        fallback={
          <>
            <Show when={currentPage() === 'login'}>
              <LoginPage />
            </Show>
            <Show when={currentPage() === 'welcome'}>
              <WelcomeScreen />
            </Show>
            <Show when={currentPage() === 'chat'}>
              <ChatScreen />
            </Show>
            <Show when={currentPage() === 'admin'}>
              <AdminDashboardPage />
            </Show>
          </>
        }
      >
        {(token) => <ShareViewPage token={token()} />}
      </Show>
      <ToastContainer />
      <GlobalNoticeModal />
    </>
  );
};

export default App;
