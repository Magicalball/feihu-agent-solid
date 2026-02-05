import { createSignal } from 'solid-js';
import type { Agent } from '../types/agent';
import { agents } from '../config';
import { 
  switchToAgent, 
  showHistoryConfirm, 
  setShowHistoryConfirm, 
  pendingAgentId, 
  setPendingAgentId,
  loadHistoryMessages,
  clearMessages
} from './chatStore';
import { checkHistoryExists, fetchHistoryMessages, deleteHistorySession } from '../services/chatService';
import { showToast } from './toastStore';

// 当前选中的 Agent
export const [selectedAgent, setSelectedAgent] = createSignal<Agent | null>(null);

// 是否正在检查历史
export const [isCheckingHistory, setIsCheckingHistory] = createSignal(false);

export { agents };

/**
 * 选择 Agent（同时处理会话切换和历史检查）
 */
export const selectAgent = async (agentId: string) => {
  const agent = agents.find(a => a.id === agentId);
  if (!agent) return;

  // 先设置选中的 Agent 和切换会话
  setSelectedAgent(agent);
  switchToAgent(agentId);

  // 检查是否有历史消息
  setIsCheckingHistory(true);
  try {
    const result = await checkHistoryExists(agentId);

    // 如果检查失败，显示错误提示
    if (result.error) {
      showToast('获取历史记录失败' + result.error, 'error', 3000);
      return;
    }

    // 有历史消息，显示确认弹窗
    if (result.exists) {
      setPendingAgentId(agentId);
      setShowHistoryConfirm(true);
    }
  } catch (error) {
    console.warn('检查历史消息失败:', error);
    showToast('获取历史记录失败', 'error', 3000);
  } finally {
    setIsCheckingHistory(false);
  }
};

/**
 * 确认恢复历史消息
 */
export const confirmRestoreHistory = async () => {
  const agentId = pendingAgentId();
  if (!agentId) return;
  
  try {
    const messages = await fetchHistoryMessages(agentId);
    loadHistoryMessages(messages);
    showToast('历史消息已恢复', 'success', 2000);
  } catch (error) {
    console.error('恢复历史消息失败:', error);
    showToast('恢复历史消息失败', 'error', 3000);
  } finally {
    setShowHistoryConfirm(false);
    setPendingAgentId(null);
  }
};

/**
 * 拒绝恢复并删除历史消息
 */
export const confirmDeleteHistory = async () => {
  const agentId = pendingAgentId();
  if (!agentId) return;
  
  try {
    await deleteHistorySession(agentId);
    clearMessages();
    showToast('历史消息已删除', 'info', 2000);
  } catch (error) {
    console.error('删除历史消息失败:', error);
    showToast('删除历史消息失败', 'error', 3000);
  } finally {
    setShowHistoryConfirm(false);
    setPendingAgentId(null);
  }
};

/**
 * 关闭历史确认弹窗（不做任何操作）
 */
export const closeHistoryConfirm = () => {
  setShowHistoryConfirm(false);
  setPendingAgentId(null);
};

// 清除选中的 Agent
export const clearSelectedAgent = () => {
  setSelectedAgent(null);
};

