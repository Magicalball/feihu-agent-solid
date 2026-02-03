import type { Component } from 'solid-js';
import { createSignal, createEffect, createMemo } from 'solid-js';
import FileUploadMenu from './FileUploadMenu';
import { runWorkflowStreaming } from '../services/workflowService';
import { addUserMessage, isSending, setIsSending } from '../stores/chatStore';
import { selectedAgent } from '../stores/agentStore';
import { uploadedFiles, clearFiles } from '../stores/fileStore';
import { getTextInputVariable, getFileVariableName, getFileUploadConfig } from '../stores/appConfigStore';
import { getOrCreateUserId } from '../services/userService';
import { showToast } from '../stores/toastStore';

const ChatInput: Component = () => {
  const [input, setInput] = createSignal('');
  const [textareaRef, setTextareaRef] = createSignal<HTMLTextAreaElement>();

  // 自动调整输入框高度 - 使用 createEffect
  createEffect(() => {
    const textarea = textareaRef();
    const content = input();
    if (textarea) {
      textarea.style.height = 'auto';
      textarea.style.height = `${Math.min(textarea.scrollHeight, 200)}px`;
    }
  });

  // 获取文本输入变量名（从配置中获取）
  const textInputVariable = createMemo(() => getTextInputVariable() || 'query');
  
  // 获取文件变量名（从配置中获取）
  const fileVariableName = createMemo(() => getFileVariableName() || 'files');

  const handleSend = async () => {
    const content = input().trim();
    if (!content || isSending()) return;

    const agent = selectedAgent();
    if (!agent) return;

    setIsSending(true);
    addUserMessage(content);
    setInput('');
    clearFiles();

    try {
      // 根据配置动态构建 inputs
      const inputs: Record<string, any> = {};
      
      // 添加文本输入（使用配置中的 variable）
      const textVar = textInputVariable();
      inputs[textVar] = content;

      // 如果有上传的文件，添加到 inputs 中作为文件变量的值
      const files = uploadedFiles();
      if (files.length > 0) {
        const fileVar = fileVariableName();
        // 根据 API 文档，文件列表应该作为 inputs 中某个变量的值
        // 格式：inputs[variableName] = [FileInput, ...]
        inputs[fileVar] = files.map(file => ({
          type: file.type,
          transfer_method: file.transfer_method,
          ...(file.transfer_method === 'local_file' && { upload_file_id: file.upload_file_id }),
          ...(file.transfer_method === 'remote_url' && { remote_url: file.remote_url }),
        }));
      }

      // 使用统一的用户 ID
      const userId = getOrCreateUserId();

      await runWorkflowStreaming({
        inputs,
        user: userId,
        response_mode: 'streaming',
      });
    } catch (error) {
      console.error('发送失败:', error);
      const errorMessage = error instanceof Error ? error.message : '发送失败，请重试';
      showToast(errorMessage, 'error', 4000);
    } finally {
      setIsSending(false);
    }
  };

  const handleKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div class="fixed bottom-0 left-0 right-0 glass-sm
                border-t border-white/20">
      <div class="max-w-4xl mx-auto flex items-end gap-3 md:gap-4 p-4 md:p-5">
        <FileUploadMenu />
        <div class="flex-1 relative">
          <textarea
            ref={setTextareaRef}
            value={input()}
            onInput={(e) => {
              setInput(e.currentTarget.value);
            }}
            onKeyDown={handleKeyDown}
            placeholder="输入您的问题..."
            class="w-full px-4 py-3 pr-12 
                   border border-white/30 
                   rounded-2xl
                   bg-white/80 backdrop-blur-md
                   text-[rgb(var(--color-text-primary))] 
                   placeholder:text-[rgb(var(--color-text-tertiary))]
                   resize-none overflow-hidden
                   text-base
                   shadow-sm
                   focus:outline-none focus:ring-2 focus:ring-black/10 
                   focus:border-white/50
                   transition-all duration-150 ease"
            style={{
              'min-height': '48px',
              'max-height': '200px',
            }}
            rows="1"
          />
        </div>
        <button
          onClick={handleSend}
          disabled={!input().trim() || isSending()}
          class="w-11 h-11 flex items-center justify-center 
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
            class="w-5 h-5"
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
      </div>
    </div>
  );
};

export default ChatInput;

