import type { Component } from 'solid-js';
import { onMount, Show } from 'solid-js';
import { currentPage } from './stores/appStore';
import WelcomeScreen from './components/WelcomeScreen';
import ChatScreen from './components/ChatScreen';
import ToastContainer from './components/Toast';
import { getOrCreateUserId } from './services/userService';

const App: Component = () => {
  // 初始化用户 ID
  // 应用参数配置已下沉到 agentStore.selectAgent 中按 agent 独立加载
  onMount(() => {
    getOrCreateUserId();
  });

  return (
    <>
      <Show
        when={currentPage() === 'welcome' || currentPage() === 'agent-select'}
        fallback={<ChatScreen />}
      >
        <WelcomeScreen />
      </Show>
      <ToastContainer />
    </>
  );
};

export default App;
