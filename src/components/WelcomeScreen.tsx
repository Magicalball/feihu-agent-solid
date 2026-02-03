import type { Component } from 'solid-js';
import { createSignal, Show, createMemo } from 'solid-js';
import { currentPage, showAgentSelector } from '../stores/appStore';
import AgentSelector from './AgentSelector';

const WelcomeScreen: Component = () => {
  const [isButtonExpanding, setIsButtonExpanding] = createSignal(false);

  const handleStart = () => {
    setIsButtonExpanding(true);
    // 延迟切换状态，让按钮先开始放大动画
    setTimeout(() => {
      showAgentSelector();
    }, 300);
  };

  const isAgentSelectPage = createMemo(() => currentPage() === 'agent-select');

  return (
    <div class="flex flex-col items-center justify-center min-h-screen px-4 py-8 gap-16 md:gap-24">
      <h1 class="text-4xl md:text-6xl font-light text-[rgb(var(--color-text-primary))] tracking-tight text-center max-w-2xl leading-tight">
        What can I do for you?
      </h1>
      
      {/* Start 按钮 - 当不在 agent-select 页面时显示 */}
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
                 ${isButtonExpanding() ? 'scale-[2.5] opacity-0 pointer-events-none rounded-full' : ''}`}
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

