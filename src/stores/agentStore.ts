import { createSignal } from 'solid-js';
import type { Agent } from '../types/agent';
import { agents } from '../config';
import { switchToAgent, setShowHistoryConfirm, setPendingAgentId } from './chatStore';
import { fetchAgentParameters } from '../services/parameterService';
import { setAppConfig, setIsConfigLoading, setConfigError } from './appConfigStore';
import { clearFiles } from './fileStore';
import { showToast } from './toastStore';

export const [selectedAgent, setSelectedAgent] = createSignal<Agent | null>(null);

// 注意：历史消息检查已移除，历史消息属于会话而非 Agent

export { agents };

/**
 * 选择 Agent（仅处理配置加载，不再触发会话切换和历史检查）
 * 注意：历史消息属于会话，而非 Agent，因此不再检查 Agent 的历史消息
 */
export const selectAgent = async (agentId: string) => {
  const agent = agents.find(a => a.id === agentId);
  if (!agent) return;

  // 设置选中的 Agent
  setSelectedAgent(agent);
  
  // 更新当前使用的 Agent ID（不再清空消息，消息属于会话）
  switchToAgent(agentId);
  
  // 注意：不再清除文件状态，文件状态应属于会话而非 Agent
  // 文件状态的管理将在后续阶段中调整

  // 加载该 Agent 对应的参数配置（每个 Agent 有独立的变量名配置）
  setIsConfigLoading(true);
  setConfigError(null);
  try {
    const config = await fetchAgentParameters(agent.apiPath);
    setAppConfig(config);
  } catch (error) {
    console.error(`获取 Agent [${agentId}] 配置失败:`, error);
    const errorMessage = error instanceof Error ? error.message : '获取配置失败';
    setConfigError(errorMessage);
    showToast(`配置加载失败: ${errorMessage}`, 'warning', 5000);
  } finally {
    setIsConfigLoading(false);
  }

  // 注意：不再检查 Agent 的历史消息，因为历史消息属于会话而非 Agent
  // 会话切换时会自动加载会话的历史消息
};

// 清除选中的 Agent
export const clearSelectedAgent = () => {
  setSelectedAgent(null);
};

