import type { Component } from 'solid-js';
import { createSignal, For } from 'solid-js';
import { Dynamic } from 'solid-js/web';
import { agents, selectAgent } from '../stores/agentStore';
import { showChat } from '../stores/appStore';

const AgentSelector: Component = () => {
  const [isExiting, setIsExiting] = createSignal(false);

  const handleAgentClick = (agentId: string) => {
    selectAgent(agentId);
    setIsExiting(true);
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
                    <Dynamic component={agent.icon} class="w-6 h-6 md:w-7 md:h-7 text-[rgb(var(--color-text-secondary))]" />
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

