import { createSignal } from 'solid-js';
import { createStore, produce } from 'solid-js/store';
import type { Message } from '../types/message';
import { MAX_CONTEXT_LENGTH } from '../constants';

// 消息列表状态
export const [messages, setMessages] = createStore<Message[]>([]);

// 当前是否正在发送消息
export const [isSending, setIsSending] = createSignal(false);

// 上下文是否已截断
export const [isContextTruncated, setIsContextTruncated] = createSignal(false);

/**
 * 检查并截断上下文（保留最近的消息）
 */
const truncateContextIfNeeded = () => {
  if (messages.length > MAX_CONTEXT_LENGTH) {
    const excess = messages.length - MAX_CONTEXT_LENGTH;
    setMessages(produce((draft) => {
      draft.splice(0, excess);
    }));
    setIsContextTruncated(true);
  }
};

// 添加用户消息
export const addUserMessage = (content: string) => {
  const newMessage: Message = {
    id: `user-${Date.now()}`,
    role: 'user',
    content,
    timestamp: Date.now(),
  };
  setMessages(produce((draft) => {
    draft.push(newMessage);
  }));
  // 检查是否需要截断
  truncateContextIfNeeded();
  return newMessage.id;
};

// 添加或更新助手消息（用于流式响应）
export const addOrUpdateAssistantMessage = (content: string, isStreaming = false) => {
  const lastMessage = messages[messages.length - 1];
  
  if (lastMessage && lastMessage.role === 'assistant' && lastMessage.isStreaming) {
    // 更新现有流式消息
    setMessages(messages.length - 1, 'content', lastMessage.content + content);
    setMessages(messages.length - 1, 'isStreaming', isStreaming);
  } else {
    // 创建新消息
    const newMessage: Message = {
      id: `assistant-${Date.now()}`,
      role: 'assistant',
      content,
      timestamp: Date.now(),
      isStreaming,
    };
    setMessages(produce((draft) => {
      draft.push(newMessage);
    }));
    // 检查是否需要截断
    truncateContextIfNeeded();
  }
};

// 完成流式消息
export const finishStreamingMessage = () => {
  const lastMessage = messages[messages.length - 1];
  if (lastMessage && lastMessage.isStreaming) {
    setMessages(messages.length - 1, 'isStreaming', false);
  }
};

// 清空消息
export const clearMessages = () => {
  setMessages([]);
  setIsContextTruncated(false);
};

