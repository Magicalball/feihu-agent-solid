import { createSignal } from 'solid-js';
import type { Agent } from '../types/agent';
import { agents } from '../config';

// 当前选中的 Agent
export const [selectedAgent, setSelectedAgent] = createSignal<Agent | null>(null);

export { agents };

// 选择 Agent
export const selectAgent = (agentId: string) => {
  const agent = agents.find(a => a.id === agentId);
  if (agent) {
    setSelectedAgent(agent);
  }
};

// 清除选中的 Agent
export const clearSelectedAgent = () => {
  setSelectedAgent(null);
};

