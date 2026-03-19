import { createSignal } from 'solid-js';
import { createStore, produce } from 'solid-js/store';
import type { EditBlockDecision, Message } from '../types/message';
import { MAX_CONTEXT_LENGTH } from '../constants';
import { extractEditBlocks, materializeEdits } from '../utils/editParser';

// 当前会话的消息存储（不再绑定 agentId）
const [currentMessages, setCurrentMessages] = createStore<Message[]>([]);

// 当前使用的 Agent ID（会话内可切换，不再绑定会话）
export const [currentAgentId, setCurrentAgentId] = createSignal<string | null>(null);

/** 当前展示的会话 ID（切换会话时由 sessionStore 设置；用 signal 保证输入区取消/发送按钮随切换更新） */
const [displaySessionId, setDisplaySessionId] = createSignal<string | null>(null);
export { setDisplaySessionId };
export const getDisplaySessionId = (): string | null => displaySessionId();

/** 非当前展示会话的消息缓冲区（会话在后台流式输出时写入此处） */
const backgroundBuffers = new Map<string, Message[]>();

/** 正在发送的会话 ID 列表（支持多会话并行生成） */
const [sendingSessionIds, setSendingSessionIds] = createSignal<string[]>([]);

export const markSessionSending = (sessionId: string): void => {
  setSendingSessionIds((ids) => (ids.includes(sessionId) ? ids : [...ids, sessionId]));
};
export const unmarkSessionSending = (sessionId: string): void => {
  setSendingSessionIds((ids) => ids.filter((id) => id !== sessionId));
};
/** 指定会话是否正在发送（侧边栏「生成中」展示） */
export const isSessionSending = (sessionId: string): boolean =>
  sendingSessionIds().includes(sessionId);

/** 当前展示的会话是否正在发送（输入区发送/取消按钮用；依赖 displaySessionId signal 以在切换会话时正确更新） */
export const isSending = (): boolean => {
  const id = displaySessionId();
  return id !== null && sendingSessionIds().includes(id);
};

/** @deprecated 仅保留兼容；侧边栏请用 isSessionSending(session.id) */
export const sendingSessionId = (): string | null => sendingSessionIds()[0] ?? null;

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

/** 将当前展示的消息快照到指定会话的后台缓冲区（切换会话且该会话正在发送时调用） */
export const snapshotDisplayToBackground = (sessionId: string): void => {
  backgroundBuffers.set(sessionId, [...currentMessages]);
};

/** 获取指定会话的后台缓冲区（不移除） */
export const getBackgroundBuffer = (sessionId: string): Message[] | undefined =>
  backgroundBuffers.get(sessionId);

/** 取出并移除指定会话的后台缓冲区（切换回该会话时加载） */
export const popBackgroundBuffer = (sessionId: string): Message[] | undefined => {
  const buf = backgroundBuffers.get(sessionId);
  backgroundBuffers.delete(sessionId);
  return buf;
};

/** 获取指定会话当前应读写的消息列表（展示会话=currentMessages，否则=后台缓冲区） */
export const getMessagesForSession = (sessionId: string): Message[] => {
  if (sessionId === displaySessionId()) return currentMessages;
  return backgroundBuffers.get(sessionId) ?? [];
};

/** 删除指定会话的后台消息缓存（删除会话时调用，避免 id 复用后看到旧历史） */
export const clearSessionCache = (sessionId: string): void => {
  backgroundBuffers.delete(sessionId);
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
const truncateContextIfNeeded = (msgs: Message[]): Message[] => {
  if (msgs.length <= MAX_CONTEXT_LENGTH) return msgs;
  const excess = msgs.length - MAX_CONTEXT_LENGTH;
  return msgs.slice(excess);
};

const truncateCurrentIfNeeded = () => {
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

/** 在 run 成功、尚未有流式输出时添加一条助手占位消息（头像 + 正在处理任务...）。sessionId 用于多会话并行时写入正确会话。 */
export const addAssistantPlaceholder = (sessionId?: string | null) => {
  const targetId = sessionId ?? displaySessionId();
  const agentId = currentAgentId();
  const newMessage: Message = {
    id: `assistant-${Date.now()}`,
    role: 'assistant',
    content: STREAMING_PLACEHOLDER_TEXT,
    timestamp: Date.now(),
    isStreaming: true,
    agentId: agentId || undefined,
  };
  if (targetId === displaySessionId()) {
    setCurrentMessages(produce((draft) => {
      draft.push(newMessage);
    }));
    truncateCurrentIfNeeded();
    return;
  }
  if (targetId) {
    const buf = backgroundBuffers.get(targetId) ?? [];
    buf.push(newMessage);
    const trimmed = truncateContextIfNeeded(buf);
    backgroundBuffers.set(targetId, trimmed);
  }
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
  truncateCurrentIfNeeded();
  return newMessage.id;
};

// 添加或更新助手消息（用于流式响应）。sessionId 用于多会话并行时写入正确会话。
export const addOrUpdateAssistantMessage = (
  content: string,
  reasoningContent: string = '',
  isStreaming = false,
  sessionId?: string | null
) => {
  const targetId = sessionId ?? displaySessionId();
  const agentId = currentAgentId();
  if (targetId === displaySessionId()) {
    const lastMessage = currentMessages[currentMessages.length - 1];
    if (lastMessage && lastMessage.role === 'assistant' && lastMessage.isStreaming) {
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
      const newMessage: Message = {
        id: `assistant-${Date.now()}`,
        role: 'assistant',
        content,
        reasoningContent: reasoningContent || undefined,
        timestamp: Date.now(),
        isStreaming,
        agentId: agentId || undefined,
      };
      setCurrentMessages(produce((draft) => {
        draft.push(newMessage);
      }));
      truncateCurrentIfNeeded();
    }
    return;
  }
  if (targetId) {
    const buf = backgroundBuffers.get(targetId) ?? [];
    const lastMessage = buf[buf.length - 1];
    if (lastMessage && lastMessage.role === 'assistant' && lastMessage.isStreaming) {
      const isPlaceholder = lastMessage.content === STREAMING_PLACEHOLDER_TEXT;
      const newContent = isPlaceholder ? content : lastMessage.content + content;
      buf[buf.length - 1] = {
        ...lastMessage,
        content: newContent,
        reasoningContent: reasoningContent
          ? (lastMessage.reasoningContent || '') + reasoningContent
          : lastMessage.reasoningContent,
        isStreaming,
      };
    } else {
      buf.push({
        id: `assistant-${Date.now()}`,
        role: 'assistant',
        content,
        reasoningContent: reasoningContent || undefined,
        timestamp: Date.now(),
        isStreaming,
        agentId: agentId || undefined,
      });
    }
    backgroundBuffers.set(targetId, truncateContextIfNeeded(buf));
  }
};

// 完成流式消息。sessionId 用于多会话并行。
export const finishStreamingMessage = (sessionId?: string | null) => {
  const targetId = sessionId ?? displaySessionId();
  if (targetId === displaySessionId()) {
    const lastMessage = currentMessages[currentMessages.length - 1];
    if (lastMessage && lastMessage.isStreaming) {
      setCurrentMessages(currentMessages.length - 1, 'isStreaming', false);
    }
    return;
  }
  if (targetId) {
    const buf = backgroundBuffers.get(targetId);
    if (buf?.length) {
      const last = buf[buf.length - 1];
      if (last.isStreaming) buf[buf.length - 1] = { ...last, isStreaming: false };
    }
  }
};

/** 若最后一条是占位文案则移除。sessionId 用于多会话并行。 */
export const removeLastMessageIfPlaceholder = (sessionId?: string | null) => {
  const targetId = sessionId ?? displaySessionId();
  if (targetId === displaySessionId()) {
    const lastMessage = currentMessages[currentMessages.length - 1];
    if (lastMessage?.role === 'assistant' && lastMessage.content === STREAMING_PLACEHOLDER_TEXT) {
      setCurrentMessages(produce((draft) => {
        draft.pop();
      }));
    }
    return;
  }
  if (targetId) {
    const buf = backgroundBuffers.get(targetId);
    if (buf?.length) {
      const last = buf[buf.length - 1];
      if (last?.role === 'assistant' && last.content === STREAMING_PLACEHOLDER_TEXT) buf.pop();
    }
  }
};

/** 若最后一条是占位文案，则替换为「生成已取消」并结束流式状态。sessionId 用于多会话并行。 */
export const replacePlaceholderWithCancelled = (cancelledText: string, sessionId?: string | null) => {
  const targetId = sessionId ?? displaySessionId();
  if (targetId === displaySessionId()) {
    const lastMessage = currentMessages[currentMessages.length - 1];
    if (lastMessage?.role === 'assistant' && lastMessage.content === STREAMING_PLACEHOLDER_TEXT) {
      const idx = currentMessages.length - 1;
      setCurrentMessages(idx, 'content', cancelledText);
      setCurrentMessages(idx, 'isStreaming', false);
    }
    return;
  }
  if (targetId) {
    const buf = backgroundBuffers.get(targetId);
    if (buf?.length) {
      const last = buf[buf.length - 1];
      if (last?.role === 'assistant' && last.content === STREAMING_PLACEHOLDER_TEXT) {
        buf[buf.length - 1] = { ...last, content: cancelledText, isStreaming: false };
      }
    }
  }
};

// 清空当前 Agent 的消息
export const clearMessages = () => {
  setCurrentMessages([]);
  setIsContextTruncatedState(false);
};

const updateMessageById = (
  messageId: string,
  updater: (message: Message) => Message
): boolean => {
  const currentIndex = currentMessages.findIndex((m) => m.id === messageId);
  if (currentIndex !== -1) {
    setCurrentMessages(currentIndex, (m) => updater(m));
    return true;
  }
  for (const [sid, buf] of backgroundBuffers.entries()) {
    const idx = buf.findIndex((m) => m.id === messageId);
    if (idx !== -1) {
      buf[idx] = updater(buf[idx]);
      backgroundBuffers.set(sid, [...buf]);
      return true;
    }
  }
  return false;
};

export const applyMessageEditDecision = (
  messageId: string,
  blockIndex: number,
  decision: EditBlockDecision
): boolean => {
  if (blockIndex < 0) return false;
  return updateMessageById(messageId, (message) => {
    const next = [...(message.editDecisions ?? [])];
    next[blockIndex] = decision;
    return {
      ...message,
      editDecisions: next,
      resolvedContent: undefined,
    };
  });
};

export const saveMessageEdits = (messageId: string): boolean => {
  let saved = false;
  updateMessageById(messageId, (message) => {
    const { editBlocks } = extractEditBlocks(message.content);
    if (editBlocks.length === 0) return message;
    const decisions = editBlocks.map((_, i) => message.editDecisions?.[i] ?? 'pending');
    const hasOperated = decisions.some((d) => d === 'accepted' || d === 'rejected');
    if (!hasOperated) return message;

    saved = true;
    return {
      ...message,
      originalContent: message.originalContent ?? message.content,
      hasSavedEdits: true,
    };
  });
  return saved;
};

export const revertMessageEdits = (messageId: string): boolean => {
  let reverted = false;
  updateMessageById(messageId, (message) => {
    if (!message.originalContent) return message;
    reverted = true;
    return {
      ...message,
      content: message.originalContent,
      originalContent: undefined,
      hasSavedEdits: false,
      editDecisions: undefined,
      resolvedContent: undefined,
    };
  });
  return reverted;
};

