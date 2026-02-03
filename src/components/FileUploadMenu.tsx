import type { Component } from 'solid-js';
import { createSignal, Show, createMemo, createEffect, onCleanup } from 'solid-js';
import { uploadFile, isValidUrl } from '../services/fileService';
import { addFileById, addFileByUrl } from '../stores/fileStore';
import { 
  getDocumentUploadLimit, 
  getDocumentTransferMethods 
} from '../stores/appConfigStore';
import { uploadedFiles } from '../stores/fileStore';
import { showToast } from '../stores/toastStore';

interface FileUploadMenuProps {
  onFileAdded?: () => void;
}

const FileUploadMenu: Component<FileUploadMenuProps> = (props) => {
  const [isOpen, setIsOpen] = createSignal(false);
  const [urlInput, setUrlInput] = createSignal('');
  const [isUploading, setIsUploading] = createSignal(false);
  
  let buttonRef: HTMLButtonElement | undefined;
  let menuRef: HTMLDivElement | undefined;

  // 点击外部关闭下拉框 - 使用 createEffect 处理 DOM 事件
  createEffect(() => {
    if (!isOpen()) return;
    
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        buttonRef && 
        menuRef &&
        !buttonRef.contains(target) && 
        !menuRef.contains(target)
      ) {
        setIsOpen(false);
      }
    };

    // 使用 setTimeout 确保事件在下一个事件循环中注册，避免立即触发
    setTimeout(() => {
      document.addEventListener('mousedown', handleClickOutside);
    }, 0);

    onCleanup(() => {
      document.removeEventListener('mousedown', handleClickOutside);
    });
  });
  
  // 获取上传限制
  const uploadLimit = createMemo(() => getDocumentUploadLimit());
  
  // 获取支持的传输方式
  const transferMethods = createMemo(() => getDocumentTransferMethods());
  
  // 检查是否支持本地文件上传
  const supportsLocalFile = createMemo(() => transferMethods().includes('local_file'));
  
  // 检查是否支持 URL 上传
  const supportsRemoteUrl = createMemo(() => transferMethods().includes('remote_url'));
  
  // 检查是否达到上传限制
  const isUploadLimitReached = createMemo(() => {
    const files = uploadedFiles();
    return files.length >= uploadLimit();
  });

  const handleLocalUpload = async () => {
    if (isUploadLimitReached()) {
      showToast(`最多只能上传 ${uploadLimit()} 个文件`, 'warning', 3000);
      return;
    }
    
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.txt,.md,.pdf,.html,.xlsx,.xls,.docx,.csv,.eml,.msg,.pptx,.ppt,.xml,.epub';
    input.onchange = async (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (file) {
        if (isUploadLimitReached()) {
          showToast(`最多只能上传 ${uploadLimit()} 个文件`, 'warning', 3000);
          return;
        }
        
        setIsUploading(true);
        try {
          const { fileId, type } = await uploadFile(file);
          addFileById(fileId, type);
          props.onFileAdded?.();
          setIsOpen(false);
          showToast('文件上传成功', 'success', 2000);
        } catch (error) {
          console.error('文件上传失败:', error);
          const errorMessage = error instanceof Error ? error.message : '文件上传失败，请重试';
          showToast(errorMessage, 'error', 4000);
        } finally {
          setIsUploading(false);
        }
      }
    };
    input.click();
  };

  const handleUrlUpload = () => {
    if (isUploadLimitReached()) {
      showToast(`最多只能上传 ${uploadLimit()} 个文件`, 'warning', 3000);
      return;
    }
    
    const url = urlInput().trim();
    if (!url) {
      showToast('请输入有效的 URL', 'warning', 3000);
      return;
    }
    if (!isValidUrl(url)) {
      showToast('URL 格式不正确', 'error', 3000);
      return;
    }
    addFileByUrl(url);
    setUrlInput('');
    props.onFileAdded?.();
    setIsOpen(false);
    showToast('文件 URL 添加成功', 'success', 2000);
  };

  return (
    <div class="relative shrink-0">
      <button
        ref={buttonRef}
        onClick={() => setIsOpen(!isOpen())}
        class="w-11 h-11 flex items-center justify-center 
               rounded-full
               border border-white/30 bg-white/50 backdrop-blur-md
               hover:bg-white/80 hover:border-white/50
               active:bg-white/70 active:scale-[0.95]
               transition-all duration-150 ease
               cursor-pointer
               disabled:opacity-50 disabled:cursor-not-allowed 
               disabled:hover:bg-white/50 disabled:hover:border-white/30 
               disabled:active:bg-white/50 disabled:active:scale-100"
        disabled={isUploading()}
      >
        <svg
          class="w-5 h-5 text-[rgb(var(--color-text-secondary))]"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            stroke-linecap="round"
            stroke-linejoin="round"
            stroke-width="2"
            d="M12 4v16m8-8H4"
          />
        </svg>
      </button>

      <Show when={isOpen()}>
        <div 
          ref={menuRef}
          class="absolute bottom-full mb-3 left-0 
                 glass-sm
                 rounded-2xl 
                 p-2 min-w-[240px] z-50"
        >
          <Show when={supportsLocalFile()}>
            <button
              onClick={handleLocalUpload}
              class="w-full text-left px-4 py-2.5 
                     rounded-sm
                     text-sm text-[rgb(var(--color-text-primary))] 
                     flex items-center
                     hover:bg-[rgb(var(--color-bg-tertiary))] 
                     active:bg-[rgb(var(--color-bg-tertiary))] active:scale-[0.98]
                     transition-all duration-150 ease
                     cursor-pointer
                     disabled:opacity-50 disabled:cursor-not-allowed 
                     disabled:hover:bg-transparent disabled:hover:scale-100 
                     disabled:active:bg-transparent disabled:active:scale-100"
              disabled={isUploading() || isUploadLimitReached()}
            >
              <svg
                class="w-4 h-4 mr-2 text-[rgb(var(--color-text-secondary))]"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  stroke-width="2"
                  d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"
                />
              </svg>
              本地上传文件
            </button>
          </Show>
          <Show when={supportsLocalFile() && supportsRemoteUrl()}>
            <div class="border-t border-[rgb(var(--color-border))] my-1.5"></div>
          </Show>
          <Show when={supportsRemoteUrl()}>
            <div class="px-2 py-1">
              <input
                type="text"
                value={urlInput()}
                onInput={(e) => setUrlInput(e.currentTarget.value)}
                placeholder="输入文件 URL"
                class="w-full px-3 py-2 text-sm 
                       border border-white/30 
                       rounded-xl
                       bg-white/80 backdrop-blur-md
                       text-[rgb(var(--color-text-primary))] 
                       placeholder:text-[rgb(var(--color-text-tertiary))]
                       focus:outline-none focus:ring-2 
                       focus:ring-black/10 
                       focus:border-white/50
                       transition-all duration-150 ease
                       disabled:opacity-50 disabled:cursor-not-allowed"
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    handleUrlUpload();
                  }
                }}
                disabled={isUploadLimitReached()}
              />
              <button
                onClick={handleUrlUpload}
                class="mt-2 w-full px-3 py-2 text-sm 
                       rounded-xl
                       bg-[rgb(var(--color-primary))] text-white 
                       shadow-sm
                       hover:bg-[rgb(var(--color-primary-hover))] hover:shadow-md
                       active:bg-[rgb(var(--color-primary))] active:scale-[0.97]
                       transition-all duration-150 ease
                       cursor-pointer
                       disabled:bg-[rgb(var(--color-text-tertiary))] 
                       disabled:cursor-not-allowed 
                       disabled:hover:bg-[rgb(var(--color-text-tertiary))] 
                       disabled:hover:shadow-sm 
                       disabled:active:bg-[rgb(var(--color-text-tertiary))] 
                       disabled:active:scale-100"
                disabled={isUploadLimitReached()}
              >
                通过 URL 上传
              </button>
            </div>
          </Show>
        </div>
      </Show>
    </div>
  );
};

export default FileUploadMenu;

