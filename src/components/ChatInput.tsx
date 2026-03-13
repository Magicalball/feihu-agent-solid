import type { Component } from 'solid-js';
import { createSignal, createEffect, createMemo, For, Show, on, onCleanup } from 'solid-js';
import { Dynamic } from 'solid-js/web';
import FileUploadMenu from './FileUploadMenu';
import { runWorkflowStreaming, buildWorkflowInputs } from '../services/workflowService';
import { addUserMessage, isSending, markSessionSending, unmarkSessionSending, finishStreamingMessage, replacePlaceholderWithCancelled, clearCurrentAgent } from '../stores/chatStore';
import { selectedAgent, clearSelectedAgent } from '../stores/agentStore';
import { updateCurrentSessionAgentId, currentSessionId } from '../stores/sessionStore';
import { uploadedFiles, clearFiles, removeFileAt, setUploadedFiles, uploadingFile } from '../stores/fileStore';
import { getTextInputVariable, getFileVariableName } from '../stores/appConfigStore';
import { getOrCreateUserId } from '../services/userService';
import { showToast } from '../stores/toastStore';
import { syncSessionMessages } from '../stores/sessionStore';
import { MAX_INPUT_LENGTH } from '../constants';
import {
  TOAST_CANCELLED,
  TOAST_CONFIG_NO_FILE_VAR,
  TOAST_CONFIG_NO_TEXT_VAR,
  TOAST_INPUT_MAX_LENGTH,
  TOAST_SEND_FAILED,
  STREAMING_CANCELLED_TEXT,
  TASK_CANCELLED_BY_NAVIGATION,
} from '../constants/copy';

interface ChatInputProps {
  isVisible?: boolean;
  /** 无 Agent 时点击「选择 Agent」按钮触发，用于打开 Agent 选择弹窗 */
  onOpenAgentSelect?: () => void;
}

const ChatInput: Component<ChatInputProps> = (props) => {
  // 淡入动画样式
  const fadeInClass = createMemo(() => props.isVisible 
    ? 'opacity-100' 
    : 'opacity-0');
  const [input, setInput] = createSignal('');
  const [textareaRef, setTextareaRef] = createSignal<HTMLTextAreaElement>();
  
  /** 按会话保存 AbortController，支持多会话并行生成时分别取消 */
  const abortControllerMap = new Map<string, AbortController>();

  // 计算剩余字数
  const remainingChars = createMemo(() => MAX_INPUT_LENGTH - input().length);
  const isOverLimit = createMemo(() => remainingChars() < 0);

  // 自动调整输入框高度：空内容固定 48px，有内容时按 scrollHeight 限制在 48~200px，避免异常变大不缩小
  const MIN_TEXTAREA_HEIGHT = 48;
  const MAX_TEXTAREA_HEIGHT = 200;
  createEffect(on(
    () => [input(), textareaRef()] as const,
    ([value, textarea]) => {
      if (!textarea) return;
      if (!(value ?? '').trim()) {
        textarea.style.height = `${MIN_TEXTAREA_HEIGHT}px`;
        textarea.style.overflowY = 'hidden';
        return;
      }
      textarea.style.height = 'auto';
      const rafId = requestAnimationFrame(() => {
        const h = Math.max(MIN_TEXTAREA_HEIGHT, Math.min(textarea.scrollHeight, MAX_TEXTAREA_HEIGHT));
        textarea.style.height = `${h}px`;
        textarea.style.overflowY = textarea.scrollHeight > MAX_TEXTAREA_HEIGHT ? 'auto' : 'hidden';
      });
      onCleanup(() => cancelAnimationFrame(rafId));
    }
  ));

  // 获取文本输入变量名
  const textInputVariable = createMemo(() => getTextInputVariable());
  
  // 获取文件变量名
  const fileVariableName = createMemo(() => getFileVariableName());

  const isDocReviewMode = createMemo(() => selectedAgent()?.id === 'doc-review');

  const getFileChipText = (file: { transfer_method: string; display_name?: string; remote_url?: string; upload_file_id?: string }) => {
    // 优先使用 display_name（本地文件名 / URL）
    if (file.display_name && file.display_name.trim().length > 0) return file.display_name;
    if (file.transfer_method === 'remote_url') return file.remote_url || '远程文件';
    return file.upload_file_id || '本地文件';
  };

  const handleInputChange = (value: string) => {
    if (value.length <= MAX_INPUT_LENGTH) {
      setInput(value);
    } else {
      setInput(value.slice(0, MAX_INPUT_LENGTH));
      showToast(TOAST_INPUT_MAX_LENGTH(MAX_INPUT_LENGTH), 'warning', 2000);
    }
  };

  const handleSend = async () => {
    const content = input().trim();
    if (isSending() || isOverLimit()) return;

    const agent = selectedAgent();
    if (!agent) return;

    const filesSnapshot = [...uploadedFiles()];
    if (isDocReviewMode() && filesSnapshot.length === 0) {
      showToast('文档评审需要先上传文件', 'warning', 2500);
      return;
    }
    // 非文档评审：仍保持必须有文字才允许发送
    if (!isDocReviewMode() && !content) return;

    // 检查文本输入变量配置
    const textVar = textInputVariable();
    if (!textVar) {
      showToast(TOAST_CONFIG_NO_TEXT_VAR, 'error', 5000);
      return;
    }

    // 如果上传了文件，检查文件变量配置
    if (filesSnapshot.length > 0) {
      const fileVar = fileVariableName();
      if (!fileVar) {
        showToast(TOAST_CONFIG_NO_FILE_VAR, 'error', 5000);
        return;
      }
    }

    const sid = currentSessionId();
    if (!sid) return;

    const controller = new AbortController();
    abortControllerMap.set(sid, controller);
    markSessionSending(sid);

    const fileNames = filesSnapshot.map((f) => getFileChipText(f));
    addUserMessage(content, fileNames.length > 0 ? fileNames : undefined);
    setInput('');

    try {
      const inputs = buildWorkflowInputs(
        content,
        textVar,
        filesSnapshot,
        fileVariableName()
      );
      const userId = getOrCreateUserId();

      // 一旦开始向后端发起任务，即视为这批文件已“用完”，先清空上传文件展示
      clearFiles();

      await runWorkflowStreaming(
        {
          inputs,
          user: userId,
          response_mode: 'streaming',
        },
        undefined,
        controller.signal,
        sid
      );

      await syncSessionMessages(sid);
    } catch (error) {
      if (controller.signal.aborted) {
        return;
      }
      console.error('发送失败:', error);
      showToast(TOAST_SEND_FAILED, 'error', 4000);
      if (filesSnapshot.length > 0) {
        setUploadedFiles(filesSnapshot);
      }
    } finally {
      unmarkSessionSending(sid);
      abortControllerMap.delete(sid);
      syncSessionMessages(sid).catch((err) => {
        console.warn('会话消息同步失败:', err);
      });
    }
  };

  const handleCancel = () => {
    const sid = currentSessionId();
    if (!sid) return;
    const controller = abortControllerMap.get(sid);
    if (controller) {
      controller.abort();
      replacePlaceholderWithCancelled(STREAMING_CANCELLED_TEXT, sid);
      finishStreamingMessage(sid);
      unmarkSessionSending(sid);
      abortControllerMap.delete(sid);
      showToast(TOAST_CANCELLED, 'info', 2000);
    }
  };

  const handleKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (isSending()) {
        handleCancel();
      } else {
        handleSend();
      }
    }
  };

  onCleanup(() => {
    // 因跳转页面（管理后台等）导致卸载时：先把占位改为「任务已取消」再 abort，回来时能看到正确状态
    abortControllerMap.forEach((controller, sid) => {
      replacePlaceholderWithCancelled(TASK_CANCELLED_BY_NAVIGATION, sid);
      finishStreamingMessage(sid);
      unmarkSessionSending(sid);
      controller.abort();
    });
    abortControllerMap.clear();
  });

  return (
    <div class="shrink-0 bg-transparent pb-[max(0.5rem,env(safe-area-inset-bottom))]">
      <div class="max-w-full min-w-[240px] sm:max-w-[640px] md:max-w-[960px] mx-auto p-3 sm:p-4 md:p-5 bg-transparent">
        {/* 上传文件展示：输入框上方的小卡片 */}
        <Show when={uploadedFiles().length > 0 || uploadingFile()}>
          <div class="flex flex-wrap gap-2 mb-3">
            <Show when={uploadingFile()}>
              <div
                class="inline-flex items-center max-w-full
                       bg-white/60 backdrop-blur-sm
                       border border-white/30
                       rounded-xl
                       px-3 py-2
                       shadow-sm
                       text-sm text-[rgb(var(--color-text-primary))]"
              >
                <span class="truncate max-w-[180px] sm:max-w-[260px] md:max-w-[420px]">
                  {uploadingFile()?.fileName}
                </span>
                <span class="ml-2 text-xs text-[rgb(var(--color-text-tertiary))] shrink-0">
                  正在上传...
                </span>
              </div>
            </Show>
            <For each={uploadedFiles()}>
              {(file, index) => (
                <div
                  class="group relative inline-flex items-center max-w-full
                         bg-white/60 backdrop-blur-sm
                         border border-white/30
                         rounded-xl
                         px-3 py-2 pr-9
                         shadow-sm
                         text-sm text-[rgb(var(--color-text-primary))]"
                >
                  <span class="truncate max-w-[180px] sm:max-w-[260px] md:max-w-[420px]">
                    {getFileChipText(file)}
                  </span>
                  <span class="ml-2 text-xs text-[rgb(var(--color-text-tertiary))] shrink-0">
                    {file.type}
                  </span>
                  <button
                    type="button"
                    aria-label="删除文件"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      removeFileAt(index());
                    }}
                    class="absolute right-2 top-1/2 -translate-y-1/2
                           w-5 h-5 rounded-full
                           flex items-center justify-center
                           text-[rgb(var(--color-text-secondary))]
                           bg-white/70 border border-white/30
                           opacity-100 sm:opacity-0 sm:group-hover:opacity-100
                           hover:bg-white/90
                           transition-all duration-150 ease
                           focus:outline-none focus:ring-2 focus:ring-black/10"
                  >
                    <svg
                      class="w-3.5 h-3.5"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        stroke-linecap="round"
                        stroke-linejoin="round"
                        stroke-width="2"
                        d="M6 18L18 6M6 6l12 12"
                      />
                    </svg>
                  </button>
                </div>
              )}
            </For>
          </div>
        </Show>

        <div class={`flex items-center gap-2 sm:gap-3 md:gap-4 transition-opacity duration-300 ease-out min-w-0 bg-transparent ${fadeInClass()}`}>
          <FileUploadMenu />
          {/* 中间为输入框：无 Agent 时为「选择 Agent」按钮，有 Agent 时为输入区 + 内部下方 Agent 名称行 */}
          <Show
            when={selectedAgent()}
            fallback={
              <button
                type="button"
                onClick={(e) => {
                  props.onOpenAgentSelect?.();
                  (e.currentTarget as HTMLButtonElement).blur();
                }}
                class="flex-1 min-h-[48px] px-3 py-2.5 sm:px-4 sm:py-3
                       border border-[rgb(var(--color-border))] rounded-xl sm:rounded-2xl
                       bg-white/60 backdrop-blur-sm
                       text-[rgb(var(--color-text-primary))] text-sm sm:text-base text-center
                       hover:bg-white/80 hover:border-[rgb(var(--color-border-hover))]
                       active:bg-white/90 active:scale-[0.99]
                       focus:outline-none focus:ring-2 focus:ring-black/10
                       transition-all duration-150 ease cursor-pointer"
                aria-label="点击我选择功能"
              >
                点击我选择功能
              </button>
            }
          >
            {/* 输入框容器：上方输入区，下方内部为 Agent 名称行 */}
            <div class="flex-1 flex flex-col min-h-[48px] border border-white/30 rounded-xl sm:rounded-2xl bg-gray-100/80 backdrop-blur-md shadow-sm overflow-hidden">
              <div class="flex-1 relative min-h-0">
                <textarea
                  ref={setTextareaRef}
                  value={input()}
                  onInput={(e) => handleInputChange(e.currentTarget.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="输入您的问题..."
                  maxLength={MAX_INPUT_LENGTH}
                  class={`w-full h-full min-h-[48px] px-3 py-2.5 sm:px-4 sm:py-3 pr-10 sm:pr-12 
                         border-0 bg-transparent
                         text-[rgb(var(--color-text-primary))] 
                         placeholder:text-[rgb(var(--color-text-tertiary))]
                         resize-none
                         text-sm sm:text-base
                         focus:outline-none focus:ring-0
                         transition-all duration-150 ease
                         ${isOverLimit() ? 'text-red-500' : ''}`}
                  style={{
                    'max-height': '200px',
                  }}
                  rows="1"
                />
                <Show when={input().length > MAX_INPUT_LENGTH * 0.8}>
                  <div class={`absolute bottom-1 right-2 sm:right-3 text-xs ${isOverLimit() ? 'text-red-500' : 'text-[rgb(var(--color-text-tertiary))]'}`}>
                    {input().length}/{MAX_INPUT_LENGTH}
                  </div>
                </Show>
              </div>
              {/* 输入框内部下方：当前 Agent 名称（带边框与灰色半透明背景，悬停加深）；悬停行时左侧显示 X 关闭 */}
              <div class="group shrink-0 border-t border-white/20 px-3 py-2 flex items-center gap-2 min-h-0">
                <button
                  type="button"
                  aria-label="取消选择该功能"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    clearSelectedAgent();
                    clearCurrentAgent();
                    updateCurrentSessionAgentId(null);
                  }}
                  class="flex items-center justify-center w-5 h-5 rounded-full shrink-0
                         text-[rgb(var(--color-text-secondary))]
                         opacity-100 sm:opacity-0 sm:group-hover:opacity-100
                         hover:bg-white/70 hover:text-[rgb(var(--color-text-primary))]
                         transition-all duration-150 ease
                         focus:outline-none focus:ring-2 focus:ring-black/10"
                >
                  <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
                <span class="inline-flex items-center gap-2 px-2 py-1 rounded-md
                            border border-[rgb(var(--color-border))]
                            bg-black/10 hover:bg-black/15
                            text-sm text-[rgb(var(--color-text-primary))]
                            transition-colors duration-150 ease">
                  <Dynamic component={selectedAgent()!.icon} class="w-4 h-4 text-[rgb(var(--color-text-secondary))] shrink-0" />
                  <span class="truncate max-w-[180px] sm:max-w-[240px]">{selectedAgent()!.title}</span>
                </span>
              </div>
            </div>
          </Show>
          <Show
            when={!isSending()}
            fallback={
              <button
                onClick={handleCancel}
                type="button"
                aria-label="取消发送"
                class="w-10 h-10 sm:w-12 sm:h-12 flex items-center justify-center 
                       rounded-full
                       bg-[rgb(var(--color-primary))] text-white 
                       shadow-sm
                       hover:bg-[rgb(var(--color-primary-hover))] hover:shadow-md
                       active:bg-[rgb(var(--color-primary))] active:scale-[0.95]
                       transition-all duration-150 ease
                       cursor-pointer
                       focus:outline-none focus:ring-2 focus:ring-black/20 focus:ring-offset-2
                       shrink-0"
              >
                <svg
                  class="w-4 h-4 sm:w-5 sm:h-5"
                  fill="currentColor"
                  viewBox="0 0 24 24"
                >
                  <rect x="6" y="6" width="12" height="12" rx="1" />
                </svg>
              </button>
            }
          >
            <button
              onClick={handleSend}
              disabled={
                isOverLimit() ||
                isSending() ||
                !!uploadingFile() ||
                (isDocReviewMode() ? uploadedFiles().length === 0 : !input().trim())
              }
              type="button"
              aria-label="发送消息"
              class="w-10 h-10 sm:w-12 sm:h-12 flex items-center justify-center 
                     rounded-full
                     bg-[rgb(var(--color-primary))] text-white 
                     shadow-sm
                     hover:bg-[rgb(var(--color-primary-hover))] hover:shadow-md
                     active:bg-[rgb(var(--color-primary))] active:scale-[0.95]
                     transition-all duration-150 ease
                     cursor-pointer
                     focus:outline-none focus:ring-2 focus:ring-black/20 focus:ring-offset-2
                     shrink-0
                     disabled:bg-[rgb(var(--color-text-tertiary))] 
                     disabled:cursor-not-allowed 
                     disabled:hover:bg-[rgb(var(--color-text-tertiary))] 
                     disabled:hover:shadow-sm 
                     disabled:active:bg-[rgb(var(--color-text-tertiary))] 
                     disabled:active:scale-100"
            >
              <svg
                class="w-4 h-4 sm:w-5 sm:h-5"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  stroke-width="2"
                  d="M14 5l7 7m0 0l-7 7m7-7H3"
                />
              </svg>
            </button>
          </Show>
        </div>
      </div>
    </div>
  );
};

export default ChatInput;

