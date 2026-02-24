import type { Component } from 'solid-js';
import { onMount, Show } from 'solid-js';
import { currentPage, setCurrentPage, setUserProfile, showLogin } from './stores/appStore';
import WelcomeScreen from './components/WelcomeScreen';
import ChatScreen from './components/ChatScreen';
import LoginPage from './components/LoginPage';
import ToastContainer from './components/Toast';
import { getOrCreateUserId } from './services/userService';
import { hasStarted, getAccessToken, getStoredProfile, checkAuth } from './services/authService';

const App: Component = () => {
  // 初始化：用户 ID；根据持久化决定是否跳过 welcome；有 token 时校验会话，无 token 且已走过 Start 视为游客（设计文档 6）
  onMount(() => {
    getOrCreateUserId();
    if (!hasStarted() && !getAccessToken()) return;
    if (getAccessToken()) {
      checkAuth().then((result) => {
        if (result.loggedIn) {
          setCurrentPage('agent-select');
          setUserProfile(getStoredProfile());
        } else {
          setUserProfile(null);
          showLogin();
        }
      });
    } else {
      setCurrentPage('agent-select');
      setUserProfile(null);
    }
  });

  return (
    <>
      <Show when={currentPage() === 'login'}>
        <LoginPage />
      </Show>
      <Show when={currentPage() === 'welcome' || currentPage() === 'agent-select'}>
        <WelcomeScreen />
      </Show>
      <Show when={currentPage() === 'chat'}>
        <ChatScreen />
      </Show>
      <ToastContainer />
    </>
  );
};

export default App;
