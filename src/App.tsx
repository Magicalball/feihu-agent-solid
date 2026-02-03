import type { Component } from 'solid-js';
import { onMount, Show } from 'solid-js';
import { currentPage } from './stores/appStore';
import WelcomeScreen from './components/WelcomeScreen';
import AgentSelector from './components/AgentSelector';
import ChatScreen from './components/ChatScreen';
import ToastContainer from './components/Toast';
import { fetchParameters } from './services/parameterService';
import { setAppConfig, setIsConfigLoading, setConfigError } from './stores/appConfigStore';
import { getOrCreateUserId } from './services/userService';
import { showToast } from './stores/toastStore';

const App: Component = () => {
  // 初始化：获取应用配置和用户 ID
  onMount(async () => {
    // 初始化用户 ID
    getOrCreateUserId();
    
    // 获取应用参数配置（不阻塞页面，失败时仅提示）
    setIsConfigLoading(true);
    try {
      const config = await fetchParameters();
      setAppConfig(config);
    } catch (error) {
      console.error('获取应用配置失败:', error);
      const errorMessage = error instanceof Error ? error.message : '获取配置失败';
      setConfigError(errorMessage);
      // 显示 toast 提示，但不阻止页面正常使用
      showToast(`配置加载失败: ${errorMessage}`, 'warning', 5000);
    } finally {
      setIsConfigLoading(false);
    }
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
