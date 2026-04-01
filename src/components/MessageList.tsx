import type { Component } from 'solid-js';
import { For, Show, createSignal, createEffect, createMemo, on } from 'solid-js';
import { getCurrentMessages, isContextTruncated } from '../stores/chatStore';
import MessageItem from './MessageItem';
import { MAX_CONTEXT_LENGTH } from '../constants/limits';

interface MessageListProps {
  readonly?: boolean;
  onShareSession?: (targetAssistantMessageId: string) => void;
  onClearSession?: () => void;
}

const MessageList: Component<MessageListProps> = (props) => {
  let containerRef: HTMLDivElement | undefined;
  const [userScrolledUp, setUserScrolledUp] = createSignal(false);

  // 获取当前 Agent 的消息列表（响应式）
  // 显式读取最后一条的 content/reasoningContent，使流式追加时 store 能触发本 memo 重算，从而更新列表展示
  const currentMessages = createMemo(() => {
    const msgs = getCurrentMessages();
    if (msgs.length > 0) {
      const last = msgs[msgs.length - 1];
      void last.content;
      if (last.reasoningContent !== undefined) void last.reasoningContent;
    }
    return msgs;
  });

  // 检查最后一条消息是否正在流式输出
  const isStreaming = createMemo(() => {
    const msgs = currentMessages();
    const lastMsg = msgs[msgs.length - 1];
    return lastMsg?.isStreaming ?? false;
  });

  // 滚动到底部
  const scrollToBottom = () => {
    if (containerRef) {
      containerRef.scrollTo({
        top: containerRef.scrollHeight,
        behavior: 'smooth',
      });
    }
  };

  // 监听用户滚动
  const handleScroll = () => {
    if (!containerRef) return;
    const { scrollTop, scrollHeight, clientHeight } = containerRef;

    const isAtBottom = scrollHeight - scrollTop - clientHeight < 100;

    if (!isAtBottom && isStreaming()) {
      setUserScrolledUp(true);
    }
    // 如果用户滚动回底部，重置状态
    if (isAtBottom) {
      setUserScrolledUp(false);
    }
  };

  // 流式输出时自动滚动到底部
  createEffect(on(
    () => {
      const msgs = currentMessages();
      return msgs[msgs.length - 1]?.content;
    },
    () => {
      if (isStreaming() && !userScrolledUp()) {
        scrollToBottom();
      }
    }
  ));

  // 新消息添加时重置滚动状态并滚动到底部
  createEffect(on(
    () => currentMessages().length,
    (len, prevLen) => {
      if (len > (prevLen ?? 0)) {
        setUserScrolledUp(false);
        scrollToBottom();
      }
    }
  ));

  return (
    <div 
      ref={containerRef}
      onScroll={handleScroll}
      class="flex-1 overflow-y-auto px-3 sm:px-4 md:px-6 py-4 sm:py-6 md:py-8 pb-[calc(7rem+max(0.5rem,env(safe-area-inset-bottom)))] sm:pb-[calc(8rem+env(safe-area-inset-bottom))] md:pb-[calc(10rem+env(safe-area-inset-bottom))]"
    >
      <div class="w-full max-w-[960px] mx-auto">
        <Show when={isContextTruncated()}>
          <div class="text-center text-sm text-[rgb(var(--color-text-tertiary))] mb-4 py-2 bg-[rgb(var(--color-bg-tertiary))] rounded-lg">
            上下文已达到上限，仅显示最近{MAX_CONTEXT_LENGTH}条消息，请使用【清空会话】功能以继续对话。
          </div>
        </Show>
        <For each={currentMessages()}>
          {(message, index) => (
            <MessageItem
              message={message}
              isLastMessage={index() === currentMessages().length - 1}
              readonly={props.readonly}
              onShareSession={props.onShareSession}
              onClearSession={props.onClearSession}
            />
          )}
        </For>
      </div>
    </div>
  );
};

export default MessageList;

