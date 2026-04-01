import type { Component } from 'solid-js';
import { createEffect, createMemo, createSignal, For, onCleanup, Show } from 'solid-js';
import type { Message } from '../types/message';
import {
  AI_CONTENT_DISCLAIMER,
  PLACEHOLDER_ANIMATION_CHARS,
  PLACEHOLDER_PREFIX,
  STREAMING_CANCELLED_TEXT,
  TOAST_COPY_FAILED,
  TOAST_COPY_SUCCESS,
  TOAST_SEND_FAILED,
} from '../constants/copy';
import {
  applyMessageEditDecision,
  isSending,
  saveMessageEdits,
  STREAMING_PLACEHOLDER_TEXT,
} from '../stores/chatStore';
import MarkdownRenderer from './MarkdownRenderer';
import { FaSolidRobot, FaSolidSave } from 'solid-icons/fa';
import { IoReturnUpBackOutline } from 'solid-icons/io';
import { FiCopy, FiShare2, FiTrash2 } from 'solid-icons/fi';
import { showToast } from '../stores/toastStore';
import { extractEditBlocks } from '../utils/editParser';
import { setEditBlockDecision } from '../stores/editBlockStore';
import { syncCurrentSessionMessages } from '../stores/sessionStore';

interface MessageItemProps {
  message: Message;
  isLastMessage?: boolean;
  readonly?: boolean;
  onShareSession?: (targetAssistantMessageId: string) => void;
  onClearSession?: () => void;
  hideShareAction?: boolean;
}

const MessageItem: Component<MessageItemProps> = (props) => {
  const isUser = createMemo(() => props.message.role === 'user');
  const isPlaceholder = createMemo(() => !isUser() && props.message.content === STREAMING_PLACEHOLDER_TEXT);
  const [animIndex, setAnimIndex] = createSignal(0);
  /** 保留原有逻辑：占位与“生成已取消”不展示右上角复制按钮 */
  const showCopyButton = createMemo(() => !isPlaceholder() && props.message.content !== STREAMING_CANCELLED_TEXT);
  const showQuickActionsContainer = createMemo(() => !props.readonly && !isUser());
  const quickActionsEnabled = createMemo(() =>
    !isSending() &&
    !props.message.isStreaming &&
    !isPlaceholder() &&
    props.message.content.trim() &&
    props.message.content !== STREAMING_PLACEHOLDER_TEXT &&
    props.message.content !== STREAMING_CANCELLED_TEXT
  );
  const hasRenderedEditBlocks = createMemo(() => {
    const source = props.message.resolvedContent ?? props.message.content;
    if (extractEditBlocks(source).editBlocks.length > 0) return true;
    if (props.message.originalContent) {
      return extractEditBlocks(props.message.originalContent).editBlocks.length > 0;
    }
    return false;
  });
  const hasSavedEdits = createMemo(() => !!props.message.hasSavedEdits && !!props.message.originalContent);
  const hasEditedDecisions = createMemo(() =>
    (props.message.editDecisions ?? []).some(
      (d) => d === 'accepted' || d === 'rejected'
    )
  );

  createEffect(() => {
    if (!isPlaceholder()) return;
    const id = setInterval(() => {
      setAnimIndex((i) => (i + 1) % PLACEHOLDER_ANIMATION_CHARS.length);
    }, 150);
    onCleanup(() => clearInterval(id));
  });

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(props.message.content);
      showToast(TOAST_COPY_SUCCESS, 'success', 2000);
    } catch (error) {
      console.error('复制失败:', error);
      showToast(TOAST_COPY_FAILED, 'error', 2000);
    }
  };

  const handleEditDecisionChange = async (blockIndex: number, decision: 'pending' | 'accepted' | 'rejected') => {
    const changed = applyMessageEditDecision(props.message.id, blockIndex, decision);
    if (!changed) return;
    try {
      await syncCurrentSessionMessages();
    } catch (error) {
      console.error('保存编辑决策失败:', error);
      showToast(TOAST_SEND_FAILED, 'error', 2000);
    }
  };

  const handleSaveEdits = async () => {
    const changed = saveMessageEdits(props.message.id);
    if (!changed) return;
    try {
      await syncCurrentSessionMessages();
      showToast('修改已保存', 'success', 2000);
    } catch (error) {
      console.error('保存修改失败:', error);
      showToast(TOAST_SEND_FAILED, 'error', 2000);
    }
  };

  const handleRevertEdits = async () => {
    // 仅回退「当前尚未保存」的修改：清空当前消息的编辑决策（全部设为 pending），不回滚已保存内容
    if (!hasEditedDecisions()) return;
    const revertSource = props.message.resolvedContent ?? props.message.content;
    const { editBlocks: revertBlocks } = extractEditBlocks(revertSource);
    if (revertBlocks.length === 0) return;
    let changed = false;
    for (let i = 0; i < revertBlocks.length; i += 1) {
      const applied = applyMessageEditDecision(props.message.id, i, 'pending');
      changed = changed || applied;
    }
    if (!changed) return;
    // 同步重置 EditBlock store 中的决策，保证 UI 与消息状态一致
    const resetSource = props.message.originalContent ?? props.message.content;
    const { editBlocks: resetBlocks } = extractEditBlocks(resetSource);
    for (let i = 0; i < resetBlocks.length; i += 1) {
      const blockId = `${props.message.id}-edit-${i}`;
      setEditBlockDecision(blockId, 'pending');
    }
    try {
      await syncCurrentSessionMessages();
      showToast('已回退修改', 'success', 2000);
    } catch (error) {
      console.error('回退修改失败:', error);
      showToast(TOAST_SEND_FAILED, 'error', 2000);
    }
  };

  return (
    <div
      class={`flex gap-2 sm:gap-3 md:gap-4 mb-4 sm:mb-5 md:mb-7 ${isUser() ? 'flex-row-reverse' : ''}`}
    >
      {/* 头像 */}
      <div
        class={`w-8 h-8 sm:w-10 sm:h-10 md:w-11 md:h-11 rounded-(--radius-full) flex items-center justify-center shrink-0 overflow-hidden ${
          isUser() 
            ? 'bg-[rgb(var(--color-primary))]' 
            : ''
        }`}
      >
        <Show
          when={isUser()}
          fallback={<FaSolidRobot class="w-5 h-5 sm:w-6 sm:h-6 md:w-7 md:h-7 text-[rgb(var(--color-primary))]" />}
        >
          <svg
            class="w-3.5 h-3.5 sm:w-4 sm:h-4 md:w-5 md:h-5 text-white"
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
        class={`flex-1 w-full ${
          isUser() 
            ? 'max-w-full sm:max-w-3xl text-right' 
            : 'max-w-full sm:max-w-[640px] md:max-w-[960px]'
        }`}
      >
        <div
          class={`inline-block px-3 py-2.5 sm:px-4 sm:py-3 md:px-5 md:py-3.5 rounded-xl sm:rounded-2xl max-w-[90%] sm:max-w-[85%] md:max-w-[75%] overflow-hidden wrap-break-word ${
            isUser()
              ? 'bg-[rgb(var(--color-primary))] text-white shadow-sm'
              : 'glass-sm text-[rgb(var(--color-text-primary))]'
          }`}
        >
          <Show
            when={isUser()}
            fallback={
              <div class="relative group">
                <Show
                  when={!isPlaceholder()}
                  fallback={
                    <span>
                      {PLACEHOLDER_PREFIX}
                      <span class="inline-block w-5 text-center" aria-hidden="true">{PLACEHOLDER_ANIMATION_CHARS[animIndex()]}</span>
                    </span>
                  }
                >
                  <MarkdownRenderer
                    content={props.message.resolvedContent ?? props.message.content}
                    reasoningContent={props.message.reasoningContent}
                    messageId={props.message.id}
                    initialEditDecisions={props.message.editDecisions}
                    contentKind={props.message.resolvedContent != null ? 'resolved' : 'raw'}
                    readonly={props.readonly}
                    onEditDecisionChange={handleEditDecisionChange}
                  />
                </Show>
                <Show when={showCopyButton()}>
                  <button
                    onClick={handleCopy}
                    class="absolute top-1 right-1
                           opacity-100 sm:opacity-0 sm:group-hover:opacity-100
                           transition-opacity duration-(--transition-fast)
                           p-1 sm:p-1.5 hover:bg-[rgb(var(--color-bg-tertiary))]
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
                </Show>
              </div>
            }
          >
            <div class="whitespace-pre-wrap wrap-break-word leading-relaxed">{props.message.content}</div>
            <Show when={(props.message.attachedFileNames?.length ?? 0) > 0}>
              <div class="mt-2 flex flex-wrap gap-1.5">
                <For each={props.message.attachedFileNames}>
                  {(name) => (
                    <span
                      class="inline-flex items-center max-w-full px-2 py-1 rounded-md bg-white/20 text-white text-xs truncate"
                      title={name}
                    >
                      {name}
                    </span>
                  )}
                </For>
              </div>
            </Show>
          </Show>
        </div>
        {/* 仅助手消息显示流式状态：流式中「正在生成...」，结束后「已生成」；用户消息下不显示 */}
        <Show when={!isUser() && props.message.isStreaming && props.message.content !== STREAMING_PLACEHOLDER_TEXT}>
          <div class="text-xs text-[rgb(var(--color-text-tertiary))] mt-1.5">
            正在生成...
          </div>
        </Show>
        <Show when={!isUser() && !props.message.isStreaming && props.message.content.trim() && props.message.content !== STREAMING_PLACEHOLDER_TEXT}>
          <div class="text-xs text-[rgb(var(--color-text-tertiary))] mt-1.5">
            {AI_CONTENT_DISCLAIMER}
          </div>
        </Show>
        <Show when={showQuickActionsContainer()}>
          <div class="mt-2 flex items-center gap-3 text-sm text-[rgb(var(--color-text-secondary))]">
            {/* 复制 */}
            <div class="relative group">
              <button
                type="button"
                onClick={handleCopy}
                disabled={!quickActionsEnabled()}
                aria-label="复制"
                class="inline-flex items-center justify-center w-8 h-8 rounded-full
                       hover:bg-[rgb(var(--color-bg-tertiary))]
                       text-[rgb(var(--color-text-secondary))]
                       hover:text-[rgb(var(--color-text-primary))]
                       transition-colors duration-(--transition-fast)
                       cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <FiCopy class="w-4 h-4" />
              </button>
              <div
                class="pointer-events-none absolute -top-8 left-1/2 -translate-x-1/2
                       px-2 py-1 rounded-md text-xs
                       bg-black/90 text-white
                       shadow-lg
                       opacity-0 group-hover:opacity-100
                       transition-opacity duration-(--transition-fast)
                       whitespace-nowrap z-10"
              >
                复制
              </div>
            </div>

            {/* 分享会话（可在实验工坊中隐藏） */}
            <Show when={!props.hideShareAction}>
              <div class="relative group">
                <button
                  type="button"
                  onClick={() => props.onShareSession?.(props.message.id)}
                  disabled={!quickActionsEnabled()}
                  aria-label="分享会话"
                  class="inline-flex items-center justify-center w-8 h-8 rounded-full
                         hover:bg-[rgb(var(--color-bg-tertiary))]
                         text-[rgb(var(--color-text-secondary))]
                         hover:text-[rgb(var(--color-text-primary))]
                         transition-colors duration-(--transition-fast)
                         cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <FiShare2 class="w-4 h-4" />
                </button>
                <div
                  class="pointer-events-none absolute -top-8 left-1/2 -translate-x-1/2
                         px-2 py-1 rounded-md text-xs
                         bg-black/90 text-white
                         shadow-lg
                         opacity-0 group-hover:opacity-100
                         transition-opacity duration-(--transition-fast)
                         whitespace-nowrap z-10"
                >
                  分享会话
                </div>
              </div>
            </Show>

            {/* 清空会话 */}
            <div class="relative group">
              <button
                type="button"
                onClick={() => props.onClearSession?.()}
                disabled={!quickActionsEnabled()}
                aria-label="清空会话"
                class="inline-flex items-center justify-center w-8 h-8 rounded-full
                       hover:bg-[rgb(var(--color-bg-tertiary))]
                       text-[rgb(var(--color-text-secondary))]
                       hover:text-[rgb(var(--color-text-primary))]
                       transition-colors duration-(--transition-fast)
                       cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <FiTrash2 class="w-4 h-4" />
              </button>
              <div
                class="pointer-events-none absolute -top-8 left-1/2 -translate-x-1/2
                       px-2 py-1 rounded-md text-xs
                       bg-black/90 text-white
                       shadow-lg
                       opacity-0 group-hover:opacity-100
                       transition-opacity duration-(--transition-fast)
                       whitespace-nowrap z-10"
              >
                清空会话
              </div>
            </div>

            {/* 保存修改 */}
            <Show when={hasRenderedEditBlocks() && !props.message.isStreaming}>
              <div class="relative group">
                <button
                  type="button"
                  onClick={handleSaveEdits}
                  disabled={!quickActionsEnabled()}
                  aria-label="保存修改"
                  class="inline-flex items-center justify-center w-8 h-8 rounded-full
                         hover:bg-[rgb(var(--color-bg-tertiary))]
                         text-[rgb(var(--color-text-secondary))]
                         hover:text-[rgb(var(--color-text-primary))]
                         transition-colors duration-(--transition-fast)
                         cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <FaSolidSave class="w-4 h-4" />
                </button>
                <div
                  class="pointer-events-none absolute -top-8 left-1/2 -translate-x-1/2
                         px-2 py-1 rounded-md text-xs
                         bg-black/90 text-white
                         shadow-lg
                         opacity-0 group-hover:opacity-100
                         transition-opacity duration-(--transition-fast)
                         whitespace-nowrap z-10"
                >
                  保存修改
                </div>
              </div>
            </Show>

            {/* 回退修改 */}
            <Show when={hasRenderedEditBlocks() && hasEditedDecisions() && !props.message.isStreaming}>
              <div class="relative group">
                <button
                  type="button"
                  onClick={handleRevertEdits}
                  disabled={!quickActionsEnabled()}
                  aria-label="回退修改"
                  class="inline-flex items-center justify-center w-8 h-8 rounded-full
                         hover:bg-[rgb(var(--color-bg-tertiary))]
                         text-[rgb(var(--color-text-secondary))]
                         hover:text-[rgb(var(--color-text-primary))]
                         transition-colors duration-(--transition-fast)
                         cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <IoReturnUpBackOutline class="w-4 h-4" />
                </button>
                <div
                  class="pointer-events-none absolute -top-8 left-1/2 -translate-x-1/2
                         px-2 py-1 rounded-md text-xs
                         bg-black/90 text-white
                         shadow-lg
                         opacity-0 group-hover:opacity-100
                         transition-opacity duration-(--transition-fast)
                         whitespace-nowrap z-10"
                >
                  回退修改
                </div>
              </div>
            </Show>
          </div>
        </Show>
      </div>
    </div>
  );
};

export default MessageItem;
