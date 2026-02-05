import type { Component } from 'solid-js';
import { createSignal, Show } from 'solid-js';

interface HistoryConfirmModalProps {
  isOpen: boolean;
  onRestore: () => void;
  onDecline: () => void;
  onClose: () => void;
}

/**
 * 历史消息确认弹窗
 * 当用户切换回有历史记录的 Agent 时显示
 */
const HistoryConfirmModal: Component<HistoryConfirmModalProps> = (props) => {
  // 二次确认状态：是否显示删除确认
  const [showDeleteConfirm, setShowDeleteConfirm] = createSignal(false);

  const handleRestore = () => {
    setShowDeleteConfirm(false);
    props.onRestore();
  };

  const handleDecline = () => {
    setShowDeleteConfirm(true);
  };

  const handleConfirmDelete = () => {
    setShowDeleteConfirm(false);
    props.onDecline();
  };

  const handleCancelDelete = () => {
    setShowDeleteConfirm(false);
  };

  const handleBackdropClick = () => {
    if (!showDeleteConfirm()) {
      props.onClose();
    }
  };

  return (
    <Show when={props.isOpen}>
      {/* 背景遮罩 */}
      <div
        class="fixed inset-0 z-50 bg-black/20 backdrop-blur-sm animate-fade-in"
        onClick={handleBackdropClick}
      />
      
      {/* 弹窗内容 */}
      <div class="fixed inset-0 z-50 flex items-center justify-center p-4 pointer-events-none">
        <div
          class="glass-sm rounded-2xl p-6 md:p-8 max-w-md w-full pointer-events-auto animate-fade-in"
          onClick={(e) => e.stopPropagation()}
        >
          <Show
            when={!showDeleteConfirm()}
            fallback={
              // 二次确认：删除历史消息
              <>
                <div class="text-center mb-6">
                  <div class="w-12 h-12 mx-auto mb-4 rounded-full bg-red-100 flex items-center justify-center">
                    <svg class="w-6 h-6 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                    </svg>
                  </div>
                  <h3 class="text-lg font-semibold text-[rgb(var(--color-text-primary))] mb-2">
                    确认删除历史消息？
                  </h3>
                  <p class="text-sm text-[rgb(var(--color-text-secondary))]">
                    历史消息将被永久删除，无法恢复。
                  </p>
                </div>
                
                <div class="flex gap-3">
                  <button
                    onClick={handleCancelDelete}
                    class="flex-1 px-4 py-2.5 rounded-xl
                           bg-white/60 border border-white/30
                           text-[rgb(var(--color-text-primary))]
                           hover:bg-white/80
                           transition-all duration-150
                           focus:outline-none focus:ring-2 focus:ring-black/10"
                  >
                    取消
                  </button>
                  <button
                    onClick={handleConfirmDelete}
                    class="flex-1 px-4 py-2.5 rounded-xl
                           bg-red-500 text-white
                           hover:bg-red-600
                           transition-all duration-150
                           focus:outline-none focus:ring-2 focus:ring-red-500/50"
                  >
                    确认删除
                  </button>
                </div>
              </>
            }
          >
            {/* 首次确认：是否恢复历史消息 */}
            <div class="text-center mb-6">
              <div class="w-12 h-12 mx-auto mb-4 rounded-full bg-blue-100 flex items-center justify-center">
                <svg class="w-6 h-6 text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <h3 class="text-lg font-semibold text-[rgb(var(--color-text-primary))] mb-2">
                发现历史消息
              </h3>
              <p class="text-sm text-[rgb(var(--color-text-secondary))]">
                检测到您之前与此 Agent 的对话记录，是否恢复？
              </p>
            </div>
            
            <div class="flex gap-3">
              <button
                onClick={handleDecline}
                class="flex-1 px-4 py-2.5 rounded-xl
                       bg-white/60 border border-white/30
                       text-[rgb(var(--color-text-primary))]
                       hover:bg-white/80
                       transition-all duration-150
                       focus:outline-none focus:ring-2 focus:ring-black/10"
              >
                先不了
              </button>
              <button
                onClick={handleRestore}
                class="flex-1 px-4 py-2.5 rounded-xl
                       bg-[rgb(var(--color-primary))] text-white
                       hover:bg-[rgb(var(--color-primary-hover))]
                       transition-all duration-150
                       focus:outline-none focus:ring-2 focus:ring-black/20"
              >
                恢复
              </button>
            </div>
          </Show>
        </div>
      </div>
    </Show>
  );
};

export default HistoryConfirmModal;

