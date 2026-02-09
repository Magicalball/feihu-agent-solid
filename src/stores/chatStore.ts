import { createSignal } from 'solid-js';
import { createStore, produce } from 'solid-js/store';
import type { Message } from '../types/message';
import { MAX_CONTEXT_LENGTH } from '../constants';

// 当前 Agent 的会话存储（只保留当前激活的 Agent 会话）
const [currentMessages, setCurrentMessages] = createStore<Message[]>([]);

// 当前激活的 Agent ID
export const [currentAgentId, setCurrentAgentId] = createSignal<string | null>(null);

// 当前是否正在发送消息
export const [isSending, setIsSending] = createSignal(false);

// 上下文是否已截断
const [isContextTruncatedState, setIsContextTruncatedState] = createSignal(false);

// 是否需要显示历史消息确认弹窗
export const [showHistoryConfirm, setShowHistoryConfirm] = createSignal(false);

// 待切换的目标 Agent ID（用于弹窗确认后切换）
export const [pendingAgentId, setPendingAgentId] = createSignal<string | null>(null);

/**
 * 获取当前 Agent 的消息列表（响应式）
 */
export const getCurrentMessages = (): Message[] => {
  return currentMessages;
};

/**
 * 获取当前上下文是否已截断
 */
export const isContextTruncated = (): boolean => {
  return isContextTruncatedState();
};

/**
 * 清空当前会话内存（内部使用）
 */
const clearCurrentSession = () => {
  setCurrentMessages([]);
  setIsContextTruncatedState(false);
};

/**
 * 切换到指定 Agent 的会话
 * 注意：此函数仅负责内存切换，历史检查逻辑在 agentStore 中处理
 */
export const switchToAgent = (agentId: string) => {
  const prevAgentId = currentAgentId();
  
  // 如果切换到不同的 Agent，清空前一个 Agent 的内存
  if (prevAgentId && prevAgentId !== agentId) {
    clearCurrentSession();
  }
  
  setCurrentAgentId(agentId);
};

/**
 * 加载历史消息到当前会话
 */
export const loadHistoryMessages = (messages: Message[]) => {
  setCurrentMessages(messages);
  // 检查是否需要截断
  if (messages.length > MAX_CONTEXT_LENGTH) {
    const excess = messages.length - MAX_CONTEXT_LENGTH;
    setCurrentMessages(produce((draft) => {
      draft.splice(0, excess);
    }));
    setIsContextTruncatedState(true);
  }
};

/**
 * 检查并截断上下文（保留最近的消息）
 */
const truncateContextIfNeeded = () => {
  if (currentMessages.length > MAX_CONTEXT_LENGTH) {
    const excess = currentMessages.length - MAX_CONTEXT_LENGTH;
    setCurrentMessages(produce((draft) => {
      draft.splice(0, excess);
    }));
    setIsContextTruncatedState(true);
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
  
  setCurrentMessages(produce((draft) => {
    draft.push(newMessage);
  }));
  truncateContextIfNeeded();
  return newMessage.id;
};

// 添加或更新助手消息（用于流式响应）
export const addOrUpdateAssistantMessage = (
  content: string, 
  reasoningContent: string = '',  // 深度思考内容
  isStreaming = false
) => {
  const agentId = currentAgentId();
  if (!agentId) return;
  
  const lastMessage = currentMessages[currentMessages.length - 1];
  
  if (lastMessage && lastMessage.role === 'assistant' && lastMessage.isStreaming) {
    // 更新现有流式消息（使用 produce 模式）
    setCurrentMessages(produce((draft) => {
      const last = draft[draft.length - 1];
      last.content = last.content + content;
      // 更新深度思考内容（追加模式）
      if (reasoningContent) {
        last.reasoningContent = (last.reasoningContent || '') + reasoningContent;
      }
      last.isStreaming = isStreaming;
    }));
  } else {
    // 创建新消息
    const newMessage: Message = {
      id: `assistant-${Date.now()}`,
      role: 'assistant',
      content,
      reasoningContent: reasoningContent || undefined,  // 只有非空时才设置
      timestamp: Date.now(),
      isStreaming,
    };
    setCurrentMessages(produce((draft) => {
      draft.push(newMessage);
    }));
    truncateContextIfNeeded();
  }
};

// 完成流式消息
export const finishStreamingMessage = () => {
  const lastMessage = currentMessages[currentMessages.length - 1];
  if (lastMessage && lastMessage.isStreaming) {
    setCurrentMessages(currentMessages.length - 1, 'isStreaming', false);
  }
};

// 清空当前 Agent 的消息
export const clearMessages = () => {
  setCurrentMessages([]);
  setIsContextTruncatedState(false);
};

