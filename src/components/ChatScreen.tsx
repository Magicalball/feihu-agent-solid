import type { Component } from 'solid-js';
import { createSignal, onMount, Show, createMemo } from 'solid-js';
import MessageList from './MessageList';
import ChatInput from './ChatInput';
import { messages } from '../stores/chatStore';

const ChatScreen: Component = () => {
  const [isInputVisible, setIsInputVisible] = createSignal(false);

  // 检查是否有消息
  const hasMessages = createMemo(() => messages.length > 0);

  onMount(() => {
    // 延迟显示输入框，实现从按钮到输入框的动画
    setTimeout(() => {
      setIsInputVisible(true);
    }, 100);
  });

  return (
    <div class="flex flex-col h-screen bg-[rgb(var(--color-bg-secondary))]">
      {/* 当没有消息时显示 "What can I do for you?" */}
      <Show when={!hasMessages()}>
        <div class="flex flex-col items-center justify-center flex-1 pb-32 md:pb-40 px-4">
          <h1 class="text-4xl md:text-6xl font-light text-[rgb(var(--color-text-primary))] tracking-tight text-center max-w-2xl leading-tight">
            What can I do for you?
          </h1>
        </div>
      </Show>
      
      {/* 当有消息时显示消息列表 */}
      <Show when={hasMessages()}>
        <MessageList />
      </Show>
      
      <div
        class={`transition-all duration-(--transition-base) ${
          isInputVisible() ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
        }`}
      >
        <ChatInput />
      </div>
    </div>
  );
};

export default ChatScreen;

