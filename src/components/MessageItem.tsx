import type { Component } from 'solid-js';
import { createMemo, Show } from 'solid-js';
import type { Message } from '../types/message';
import MarkdownRenderer from './MarkdownRenderer';
import { FaSolidRobot } from 'solid-icons/fa';
import { showToast } from '../stores/toastStore';

interface MessageItemProps {
  message: Message;
}

const MessageItem: Component<MessageItemProps> = (props) => {
  const isUser = createMemo(() => props.message.role === 'user');

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(props.message.content);
      showToast('已复制到剪贴板', 'success', 2000);
    } catch (error) {
      console.error('复制失败:', error);
      showToast('复制失败', 'error', 2000);
    }
  };

  return (
    <div
      class={`flex gap-3 md:gap-4 mb-5 md:mb-7 ${isUser() ? 'flex-row-reverse' : ''}`}
    >
      {/* 头像 */}
      <div
        class={`w-10 h-10 md:w-11 md:h-11 rounded-(--radius-full) flex items-center justify-center shrink-0 overflow-hidden ${
          isUser() 
            ? 'bg-[rgb(var(--color-primary))]' 
            : ''
        }`}
      >
        <Show
          when={isUser()}
          fallback={<FaSolidRobot class="w-6 h-6 md:w-7 md:h-7 text-[rgb(var(--color-primary))]" />}
        >
          <svg
            class="w-4 h-4 md:w-5 md:h-5 text-white"
            fill="currentColor"
            viewBox="0 0 20 20"
          >
            <path
              fill-rule="evenodd"
              d="M10 9a3 3 0 100-6 3 3 0 000 6zm-7 9a7 7 0 1114 0H3z"
              clip-rule="evenodd"
            />
          </svg>
        </Show>
      </div>

      {/* 消息内容 */}
      <div
        class={`flex-1 max-w-3xl ${isUser() ? 'text-right' : ''}`}
      >
        <div
          class={`inline-block px-4 py-3 md:px-5 md:py-3.5 rounded-2xl max-w-[85%] md:max-w-[75%] ${
            isUser()
              ? 'bg-[rgb(var(--color-primary))] text-white shadow-sm'
              : 'glass-sm text-[rgb(var(--color-text-primary))]'
          }`}
        >
          <Show
            when={isUser()}
            fallback={
              <div class="relative group">
                <MarkdownRenderer content={props.message.content} />
                <button
                  onClick={handleCopy}
                  class="absolute top-1 right-1 opacity-0 group-hover:opacity-100 
                         transition-opacity duration-(--transition-fast)
                         p-1.5 hover:bg-[rgb(var(--color-bg-tertiary))] 
                         rounded-sm cursor-pointer"
                  title="复制"
                >
                  <svg
                    class="w-4 h-4 text-[rgb(var(--color-text-secondary))]"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      stroke-linecap="round"
                      stroke-linejoin="round"
                      stroke-width="2"
                      d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"
                    />
                  </svg>
                </button>
              </div>
            }
          >
            <div class="whitespace-pre-wrap leading-relaxed">{props.message.content}</div>
          </Show>
        </div>
        <Show when={props.message.isStreaming}>
          <div class="text-xs text-[rgb(var(--color-text-tertiary))] mt-1.5">
            正在输入...
          </div>
        </Show>
      </div>
    </div>
  );
};

export default MessageItem;
