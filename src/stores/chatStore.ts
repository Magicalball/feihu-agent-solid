import { createSignal } from 'solid-js';
import { createStore, produce } from 'solid-js/store';
import type { Message } from '../types/message';
import { MAX_CONTEXT_LENGTH } from '../constants';

// 按 Agent ID 隔离的会话存储
// 结构: { [agentId]: Message[] }
interface ChatSessions {
  [agentId: string]: Message[];
}

const [chatSessions, setChatSessions] = createStore<ChatSessions>({});

// 当前激活的 Agent ID
export const [currentAgentId, setCurrentAgentId] = createSignal<string | null>(null);

// 当前是否正在发送消息
export const [isSending, setIsSending] = createSignal(false);

// 上下文是否已截断（按 Agent 隔离）
const [truncatedAgents, setTruncatedAgents] = createStore<{ [agentId: string]: boolean }>({});

/**
 * 获取当前 Agent 的消息列表（响应式）
 */
export const getCurrentMessages = (): Message[] => {
  const agentId = currentAgentId();
  if (!agentId) return [];
  return chatSessions[agentId] || [];
};

/**
 * 获取当前上下文是否已截断
 */
export const isContextTruncated = (): boolean => {
  const agentId = currentAgentId();
  if (!agentId) return false;
  return truncatedAgents[agentId] || false;
};

/**
 * 切换到指定 Agent 的会话
 */
export const switchToAgent = (agentId: string) => {
  setCurrentAgentId(agentId);
  // 如果该 Agent 没有会话记录，初始化空数组
  if (!chatSessions[agentId]) {
    setChatSessions(agentId, []);
  }
};

/**
 * 检查并截断上下文（保留最近的消息）
 */
const truncateContextIfNeeded = () => {
  const agentId = currentAgentId();
  if (!agentId) return;
  
  const messages = chatSessions[agentId];
  if (messages && messages.length > MAX_CONTEXT_LENGTH) {
    const excess = messages.length - MAX_CONTEXT_LENGTH;
    setChatSessions(agentId, produce((draft) => {
      draft.splice(0, excess);
    }));
    setTruncatedAgents(agentId, true);
  }
};

// 添加用户消息
export const addUserMessage = (content: string) => {
  const agentId = currentAgentId();
  if (!agentId) return '';
  
  const newMessage: Message = {
    id: `user-${Date.now()}`,
    role: 'user',
    content,
    timestamp: Date.now(),
  };
  
  setChatSessions(agentId, produce((draft) => {
    draft.push(newMessage);
  }));
  truncateContextIfNeeded();
  return newMessage.id;
};

// 添加或更新助手消息（用于流式响应）
export const addOrUpdateAssistantMessage = (content: string, isStreaming = false) => {
  const agentId = currentAgentId();
  if (!agentId) return;
  
  const messages = chatSessions[agentId] || [];
  const lastMessage = messages[messages.length - 1];
  
  if (lastMessage && lastMessage.role === 'assistant' && lastMessage.isStreaming) {
    // 更新现有流式消息
    setChatSessions(agentId, messages.length - 1, 'content', lastMessage.content + content);
    setChatSessions(agentId, messages.length - 1, 'isStreaming', isStreaming);
  } else {
    // 创建新消息
    const newMessage: Message = {
      id: `assistant-${Date.now()}`,
      role: 'assistant',
      content,
      timestamp: Date.now(),
      isStreaming,
    };
    setChatSessions(agentId, produce((draft) => {
      draft.push(newMessage);
    }));
    truncateContextIfNeeded();
  }
};

// 完成流式消息
export const finishStreamingMessage = () => {
  const agentId = currentAgentId();
  if (!agentId) return;
  
  const messages = chatSessions[agentId] || [];
  const lastMessage = messages[messages.length - 1];
  if (lastMessage && lastMessage.isStreaming) {
    setChatSessions(agentId, messages.length - 1, 'isStreaming', false);
  }
};

// 清空当前 Agent 的消息
export const clearMessages = () => {
  const agentId = currentAgentId();
  if (!agentId) return;
  
  setChatSessions(agentId, []);
  setTruncatedAgents(agentId, false);
};

