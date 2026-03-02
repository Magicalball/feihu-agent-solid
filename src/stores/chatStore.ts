import { createSignal } from 'solid-js';
import { createStore, produce } from 'solid-js/store';
import type { Message } from '../types/message';
import { MAX_CONTEXT_LENGTH } from '../constants';

// 当前会话的消息存储（不再绑定 agentId）
const [currentMessages, setCurrentMessages] = createStore<Message[]>([]);

// 当前使用的 Agent ID（会话内可切换，不再绑定会话）
export const [currentAgentId, setCurrentAgentId] = createSignal<string | null>(null);

// 当前是否正在发送消息
export const [isSending, setIsSending] = createSignal(false);

/** 正在发送消息的会话 ID（用于侧边栏「任务进行中」展示，不随切换会话而转移） */
export const [sendingSessionId, setSendingSessionId] = createSignal<string | null>(null);

// 上下文是否已截断
const [isContextTruncatedState, setIsContextTruncatedState] = createSignal(false);

// 注意：以下状态已废弃，将在后续阶段移除
// 历史消息确认弹窗应属于会话管理，而非 Agent 管理
// 暂时保留以避免破坏现有代码

// 是否需要显示历史消息确认弹窗（废弃）
export const [showHistoryConfirm, setShowHistoryConfirm] = createSignal(false);

// 待切换的目标 Agent ID（废弃）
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
 * 切换到指定 Agent
 * 注意：此函数仅更新当前使用的 Agent ID，不再清空消息（消息属于会话，而非 Agent）
 */
export const switchToAgent = (agentId: string) => {
  setCurrentAgentId(agentId);
  // 不再清空消息，消息属于会话而非 Agent
};

/** 清除当前 Agent ID（切换/新建会话时调用，新会话需重新选择 agent） */
export const clearCurrentAgent = () => {
  setCurrentAgentId(null);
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
 * 加载会话消息（别名，用于语义清晰）
 */
export const loadSessionMessages = loadHistoryMessages;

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

/** 流式开始前占位文案，收到首段内容时会被替换 */
export const STREAMING_PLACEHOLDER_TEXT = '请稍等，正在处理任务...';

/** 在 run 成功、尚未有流式输出时添加一条助手占位消息（头像 + 正在处理任务...） */
export const addAssistantPlaceholder = () => {
  const agentId = currentAgentId();
  const newMessage: Message = {
    id: `assistant-${Date.now()}`,
    role: 'assistant',
    content: STREAMING_PLACEHOLDER_TEXT,
    timestamp: Date.now(),
    isStreaming: true,
    agentId: agentId || undefined,
  };
  setCurrentMessages(produce((draft) => {
    draft.push(newMessage);
  }));
  truncateContextIfNeeded();
};

// 添加用户消息（可选附带上传文件的显示名，用于在气泡中展示）
export const addUserMessage = (content: string, attachedFileNames?: string[]) => {
  const agentId = currentAgentId();
  // 不再要求必须有 agentId，因为消息属于会话而非 Agent
  
  const newMessage: Message = {
    id: `user-${Date.now()}`,
    role: 'user',
    content,
    timestamp: Date.now(),
    agentId: agentId || undefined, // 可选：记录消息来源的 Agent ID
    attachedFileNames: attachedFileNames?.length ? attachedFileNames : undefined,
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
  // 不再要求必须有 agentId，因为消息属于会话而非 Agent
  
  const lastMessage = currentMessages[currentMessages.length - 1];
  
  if (lastMessage && lastMessage.role === 'assistant' && lastMessage.isStreaming) {
    // 若当前是占位文案，首段流式内容替换占位符；否则追加
    const isPlaceholder = lastMessage.content === STREAMING_PLACEHOLDER_TEXT;
    const newContent = isPlaceholder ? content : lastMessage.content + content;
    const idx = currentMessages.length - 1;
    setCurrentMessages(idx, {
      ...lastMessage,
      content: newContent,
      reasoningContent: reasoningContent
        ? (lastMessage.reasoningContent || '') + reasoningContent
        : lastMessage.reasoningContent,
      isStreaming,
    });
  } else {
    // 创建新消息
    const newMessage: Message = {
      id: `assistant-${Date.now()}`,
      role: 'assistant',
      content,
      reasoningContent: reasoningContent || undefined,  // 只有非空时才设置
      timestamp: Date.now(),
      isStreaming,
      agentId: agentId || undefined, // 可选：记录消息来源的 Agent ID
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

/** 若最后一条是占位文案（请稍等，正在处理任务...）则移除，避免 workflow 结束时仍显示该气泡 */
export const removeLastMessageIfPlaceholder = () => {
  const lastMessage = currentMessages[currentMessages.length - 1];
  if (lastMessage?.role === 'assistant' && lastMessage.content === STREAMING_PLACEHOLDER_TEXT) {
    setCurrentMessages(produce((draft) => {
      draft.pop();
    }));
  }
};

/** 若最后一条是占位文案，则替换为「生成已取消」并结束流式状态（用户点击暂停时调用） */
export const replacePlaceholderWithCancelled = (cancelledText: string) => {
  const lastMessage = currentMessages[currentMessages.length - 1];
  if (lastMessage?.role === 'assistant' && lastMessage.content === STREAMING_PLACEHOLDER_TEXT) {
    const idx = currentMessages.length - 1;
    setCurrentMessages(idx, 'content', cancelledText);
    setCurrentMessages(idx, 'isStreaming', false);
  }
};

// 清空当前 Agent 的消息
export const clearMessages = () => {
  setCurrentMessages([]);
  setIsContextTruncatedState(false);
};

