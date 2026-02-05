import { createSignal } from 'solid-js';
import type { Agent } from '../types/agent';
import { agents } from '../config';
import { switchToAgent } from './chatStore';

// 当前选中的 Agent
export const [selectedAgent, setSelectedAgent] = createSignal<Agent | null>(null);

export { agents };

// 选择 Agent（同时切换会话）
export const selectAgent = (agentId: string) => {
  const agent = agents.find(a => a.id === agentId);
  if (agent) {
    setSelectedAgent(agent);
    // 切换到对应 Agent 的会话
    switchToAgent(agentId);
  }
};

// 清除选中的 Agent
export const clearSelectedAgent = () => {
  setSelectedAgent(null);
};

