import { createSignal } from 'solid-js';
import type { Agent } from '../types/agent';

// 当前选中的 Agent
export const [selectedAgent, setSelectedAgent] = createSignal<Agent | null>(null);

// 预定义的 Agent 列表
export const agents: Agent[] = [
  {
    id: 'doc-review',
    title: '文档评审 Agent',
    description: '智能文档评审助手，支持多种文档格式的评审和分析',
    icon: 'document',
  },
];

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

