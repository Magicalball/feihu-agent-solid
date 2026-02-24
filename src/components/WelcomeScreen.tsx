import type { Component } from 'solid-js';
import { createSignal, Show, createMemo, onMount } from 'solid-js';
import { currentPage, showAgentSelector, showLogin, setUserProfile } from '../stores/appStore';
import { checkAuth, setHasStarted } from '../services/authService';
import AgentSelector from './AgentSelector';

const WelcomeScreen: Component = () => {
  const [isButtonExpanding, setIsButtonExpanding] = createSignal(false);
  const [isTitleVisible, setIsTitleVisible] = createSignal(false);
  const [isButtonVisible, setIsButtonVisible] = createSignal(false);

  const handleStart = () => {
    setIsButtonExpanding(true);
    Promise.all([
      checkAuth(),
      new Promise<void>((r) => setTimeout(r, 300)),
    ]).then(([result]) => {
      if (result.loggedIn) {
        setHasStarted();
        if (result.user) setUserProfile(result.user);
        showAgentSelector();
      } else {
        setUserProfile(null);
        showLogin();
      }
    });
  };

  const isAgentSelectPage = createMemo(() => currentPage() === 'agent-select');

  onMount(() => {
    setTimeout(() => {
      setIsTitleVisible(true);
    }, 100);
    setTimeout(() => {
      setIsButtonVisible(true);
    }, 600);
  });

  return (
    <div class="flex flex-col items-center justify-center min-h-screen px-4 py-8 gap-8 md:gap-12">
      {/* Logo 和 FaeHive 文字 - 在标题上方 */}
      <div class="flex items-center gap-3">
        <img src="/logo.png" alt="Logo" class="w-12 h-12 md:w-14 md:h-14" />
        <span class="text-2xl md:text-3xl font-semibold text-[rgb(var(--color-text-primary))]">FaeHive</span>
      </div>

      {/* 标题 - 带淡入效果 */}
      <h1 
        class={`text-4xl md:text-6xl font-light text-[rgb(var(--color-text-primary))] tracking-tight text-center max-w-2xl leading-tight
                transition-all duration-500 ease-out
                ${isTitleVisible() ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'}`}
      >
        What can I do for you?
      </h1>
      
      {/* Start 按钮 - 当不在 agent-select 页面时显示，带延迟淡入 */}
      <Show when={!isAgentSelectPage()}>
        <button
          onClick={handleStart}
          class={`min-w-[140px] px-10 py-4 md:px-12 md:py-5 bg-[rgb(var(--color-primary))] text-white 
                 rounded-full cursor-pointer
                 hover:bg-[rgb(var(--color-primary-hover))] hover:shadow-lg hover:scale-[1.02]
                 transition-all duration-200 ease-out
                 text-lg md:text-xl font-medium tracking-tight
                 shadow-sm
                 active:scale-[0.98] active:shadow-sm
                 focus:outline-none focus:ring-2 focus:ring-black/20 focus:ring-offset-2
                 whitespace-nowrap overflow-visible
                 ${isButtonExpanding() ? 'scale-[2.5] opacity-0 pointer-events-none rounded-full' : ''}
                 ${isButtonVisible() && !isButtonExpanding() ? 'opacity-100 translate-y-0' : ''}
                 ${!isButtonVisible() ? 'opacity-0 translate-y-4' : ''}`}
        >
          start!
        </button>
      </Show>

      {/* AgentSelector - 当在 agent-select 页面时显示，从按钮位置动画出现 */}
      <Show when={isAgentSelectPage()}>
        <div class="animate-button-to-card">
          <AgentSelector />
        </div>
      </Show>
    </div>
  );
};

export default WelcomeScreen;

