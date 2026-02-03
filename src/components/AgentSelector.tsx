import type { Component } from 'solid-js';
import { createSignal, For } from 'solid-js';
import { agents, selectAgent } from '../stores/agentStore';
import { showChat } from '../stores/appStore';

const AgentSelector: Component = () => {
  const [isExiting, setIsExiting] = createSignal(false);

  const handleAgentClick = (agentId: string) => {
    selectAgent(agentId);
    setIsExiting(true);
    // 延迟切换页面，等待淡出动画
    setTimeout(() => {
      showChat();
    }, 300);
  };

  return (
    <div class="flex flex-col items-center justify-center px-4">
      <div class="glass-sm rounded-2xl p-6 md:p-8 max-w-2xl w-full">
        {/* 卡片标题 */}
        <h2 class="text-xl md:text-2xl font-semibold text-[rgb(var(--color-text-primary))] mb-6 md:mb-8 text-center">
          请选择 Agent
        </h2>
        
        {/* Agent 列表 */}
        <div class="grid grid-cols-1 gap-4 md:gap-5">
          <For each={agents}>
            {(agent) => (
              <div
                onClick={() => handleAgentClick(agent.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleAgentClick(agent.id);
                  }
                }}
                class={`bg-white/60 backdrop-blur-sm rounded-xl 
                        p-5 md:p-6 cursor-pointer 
                        hover:bg-white/80
                        transition-all duration-(--transition-base)
                        hover:scale-[1.01] active:scale-[0.99]
                        focus:outline-none focus:ring-2 focus:ring-[rgb(var(--color-focus))] focus:ring-offset-2
                        select-none border border-white/30
                        ${
                          isExiting() ? 'animate-fade-out pointer-events-none' : ''
                        }`}
                tabindex="0"
                role="button"
                aria-label={`选择 ${agent.title}`}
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
  );
};

export default AgentSelector;

