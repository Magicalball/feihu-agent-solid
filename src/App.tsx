import type { Component } from 'solid-js';
import { createSignal, onMount, Show } from 'solid-js';
import { currentPage, setCurrentPage, setUserProfile, showLogin } from './stores/appStore';
import WelcomeScreen from './components/WelcomeScreen';
import ChatScreen from './components/ChatScreen';
import LoginPage from './components/LoginPage';
import ToastContainer from './components/Toast';
import ShareViewPage from './components/ShareViewPage';
import { getOrCreateUserId } from './services/userService';
import { hasStarted, getAccessToken, getStoredProfile, checkAuth, clearAuthStorage } from './services/authService';
import { isFromWechatWork, getWechatWorkCodeFromUrl } from './utils/wechatWork';

const App: Component = () => {
  const [shareToken, setShareToken] = createSignal<string | null>(null);

  // 初始化：用户 ID；根据持久化决定是否跳过 welcome；有 token 时校验会话，无 token 且已走过 Start 视为游客（设计文档 6）
  onMount(() => {
    const path = window.location.pathname || '';
    const sharePathMatch = path.match(/^\/s\/([^/]+)$/);
    if (sharePathMatch && sharePathMatch[1]) {
      setShareToken(decodeURIComponent(sharePathMatch[1]));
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
          </>
        }
      >
        {(token) => <ShareViewPage token={token()} />}
      </Show>
      <ToastContainer />
    </>
  );
};

export default App;
