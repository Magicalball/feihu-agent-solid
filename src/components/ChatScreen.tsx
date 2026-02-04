import type { Component } from 'solid-js';
import { createSignal, onMount, Show, createMemo, For } from 'solid-js';
import MessageList from './MessageList';
import ChatInput from './ChatInput';
import { messages } from '../stores/chatStore';
import { agents, selectAgent, selectedAgent } from '../stores/agentStore';

const ChatScreen: Component = () => {
  const [isInputVisible, setIsInputVisible] = createSignal(false);
  const [isAgentModalOpen, setIsAgentModalOpen] = createSignal(false);

  // 检查是否有消息
  const hasMessages = createMemo(() => messages.length > 0);

  onMount(() => {
    // 延迟显示输入框，实现从按钮到输入框的动画
    setTimeout(() => {
      setIsInputVisible(true);
    }, 100);
  });

  const handleLogoClick = () => {
    setIsAgentModalOpen(true);
  };

  const handleAgentSelect = (agentId: string) => {
    selectAgent(agentId);
    setIsAgentModalOpen(false);
  };

  const handleBackdropClick = () => {
    setIsAgentModalOpen(false);
  };

  return (
    <div class="flex flex-col h-screen bg-[rgb(var(--color-bg-secondary))]">
      {/* 顶部商标展示区域 - 小屏幕独占一行 (< 1190px) */}
      <div class="w-full px-4 md:px-6 py-4 md:py-5 shrink-0 block min-[1190px]:hidden">
        <button
          onClick={handleLogoClick}
          class="flex items-center gap-2
                 cursor-pointer hover:opacity-80 transition-opacity duration-150
                 focus:outline-none focus:ring-2 focus:ring-black/10 focus:ring-offset-2 rounded-lg p-1 -m-1"
        >
          <img src="/logo.png" alt="Logo" class="w-8 h-8" />
          <span class="text-lg font-semibold text-[rgb(var(--color-text-primary))]">FlowHive</span>
        </button>
      </div>

      {/* 顶部左侧商标展示 - 大屏幕 fixed 定位 (>= 1190px) */}
      <button
        onClick={handleLogoClick}
        class="hidden min-[1190px]:flex fixed top-4 left-4 md:top-5 md:left-6 z-40 items-center gap-2
               cursor-pointer hover:opacity-80 transition-opacity duration-150
               focus:outline-none focus:ring-2 focus:ring-black/10 focus:ring-offset-2 rounded-lg p-1 -m-1"
      >
        <img src="/logo.png" alt="Logo" class="w-8 h-8" />
        <span class="text-lg font-semibold text-[rgb(var(--color-text-primary))]">FlowHive</span>
      </button>

      {/* Agent 选择弹窗 */}
      <Show when={isAgentModalOpen()}>
        {/* 背景遮罩 - 点击关闭 */}
        <div
          class="fixed inset-0 z-50 bg-black/20 backdrop-blur-sm animate-fade-in"
          onClick={handleBackdropClick}
        />
        {/* 弹窗内容 */}
        <div class="fixed inset-0 z-50 flex items-center justify-center p-4 pointer-events-none">
          <div
            class="glass-sm rounded-2xl p-6 md:p-8 max-w-2xl w-full pointer-events-auto animate-fade-in"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 class="text-xl md:text-2xl font-semibold text-[rgb(var(--color-text-primary))] mb-6 md:mb-8 text-center">
              请选择 Agent
            </h2>
            <div class="grid grid-cols-1 gap-4 md:gap-5">
              <For each={agents}>
                {(agent) => (
                  <div
                    onClick={() => handleAgentSelect(agent.id)}
                    class={`bg-white/60 backdrop-blur-sm rounded-xl 
                            p-5 md:p-6 cursor-pointer 
                            hover:bg-white/80
                            transition-all duration-(--transition-base)
                            hover:scale-[1.01] active:scale-[0.99]
                            select-none border border-white/30
                            ${selectedAgent()?.id === agent.id ? 'ring-2 ring-[rgb(var(--color-primary))]' : ''}`}
                  >
                    <div class="flex items-start gap-4 md:gap-5">
                      <div class="w-12 h-12 md:w-14 md:h-14 bg-white/50 backdrop-blur-sm rounded-xl 
                                 flex items-center justify-center shrink-0 border border-white/20">
                        <svg
                          class="w-6 h-6 md:w-7 md:h-7 text-[rgb(var(--color-text-secondary))]"
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path
                            stroke-linecap="round"
                            stroke-linejoin="round"
                            stroke-width="2"
                            d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                          />
                        </svg>
                      </div>
                      <div class="flex-1 min-w-0">
                        <h3 class="text-lg md:text-xl font-semibold text-[rgb(var(--color-text-primary))] mb-1.5 md:mb-2">
                          {agent.title}
                        </h3>
                        <p class="text-sm md:text-base text-[rgb(var(--color-text-secondary))] leading-relaxed">
                          {agent.description}
                        </p>
                      </div>
                    </div>
                  </div>
                )}
              </For>
            </div>
          </div>
        </div>
      </Show>

      {/* 当没有消息时显示 "What can I do for you?" */}
      <Show when={!hasMessages()}>
        <div class="flex flex-col items-center justify-center flex-1 pb-32 md:pb-40 px-4">
          <h1 class="text-4xl md:text-6xl font-light text-[rgb(var(--color-text-primary))] tracking-tight text-center max-w-2xl leading-tight">
            What can I do for you?
          </h1>
        </div>
      </Show>
      
      {/* 当有消息时显示消息列表 */}
      <Show when={hasMessages()}>
        <MessageList />
      </Show>
      
      <div
        class={`transition-all duration-(--transition-base) ${
          isInputVisible() ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
        }`}
      >
        <ChatInput />
      </div>
    </div>
  );
};

export default ChatScreen;

