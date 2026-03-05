import type { Component } from 'solid-js';
import { Show, createSignal } from 'solid-js';

type ShareDialogMode = 'initial' | 'exists';

interface ShareDialogProps {
  open: boolean;
  mode: ShareDialogMode;
  loading?: boolean;
  existingPublicUrl?: string;
  onClose: () => void;
  onCopyShareLink: () => void;
  onRefreshShareLink: () => void;
  onRevokeExistingLink: () => void;
}

const ShareDialog: Component<ShareDialogProps> = (props) => {
  const [showDeleteConfirm, setShowDeleteConfirm] = createSignal(false);

  return (
    <>
      <Show when={props.open}>
        <div
          class="fixed inset-0 z-50 bg-black/20 backdrop-blur-sm animate-fade-in"
          onClick={props.onClose}
        />
        <div class="fixed inset-0 z-50 flex items-center justify-center p-4 pointer-events-none">
          <div
            class="glass-sm rounded-2xl p-6 max-w-md w-full pointer-events-auto animate-fade-in"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 class="text-lg font-semibold text-[rgb(var(--color-text-primary))] mb-2">分享对话</h3>

            <Show
              when={props.mode === 'exists'}
              fallback={
                <p class="text-sm text-[rgb(var(--color-text-secondary))] mb-5 leading-relaxed">
                  创建链接后发送的消息不会被共享。具有 URL 的用户将能够查看共享对话。
                </p>
              }
            >
              <p class="text-sm text-[rgb(var(--color-text-secondary))] mb-5 leading-relaxed">
                此对话已经分享过
                <button
                  type="button"
                  onClick={() => props.existingPublicUrl && window.open(props.existingPublicUrl, '_blank', 'noopener,noreferrer')}
                  class="mx-1 underline decoration-2 underline-offset-2 text-[rgb(var(--color-text-primary))]
                         hover:text-[rgb(var(--color-primary))] cursor-pointer"
                >
                  对话
                </button>
                。
                <button
                  type="button"
                  onClick={() => setShowDeleteConfirm(true)}
                  class="underline decoration-2 underline-offset-2 text-[rgb(var(--color-text-primary))]
                         hover:text-[rgb(var(--color-primary))] cursor-pointer"
                >
                  点击此处删除
                </button>
                这个链接并创建一个新的分享链接。
              </p>
            </Show>

            <div class="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={props.onClose}
                class="px-4 py-2 rounded-xl bg-white/60 hover:bg-white/80 border border-white/30
                       text-sm text-[rgb(var(--color-text-primary))]
                       transition-all duration-150 ease
                       active:scale-[0.98]
                       focus:outline-none focus:ring-2 focus:ring-[rgb(var(--color-focus))] focus:ring-offset-2"
              >
                取消
              </button>
              <Show
                when={props.mode === 'exists'}
                fallback={
                  <button
                    type="button"
                    disabled={props.loading}
                    onClick={props.onCopyShareLink}
                    class="px-4 py-2 rounded-xl bg-[rgb(var(--color-primary))] hover:bg-[rgb(var(--color-primary-hover))]
                           text-sm text-white font-semibold
                           transition-all duration-150 ease
                           active:scale-[0.98]
                           disabled:opacity-70 disabled:cursor-not-allowed
                           focus:outline-none focus:ring-2 focus:ring-[rgb(var(--color-focus))] focus:ring-offset-2"
                  >
                    复制分享链接
                  </button>
                }
              >
                <button
                  type="button"
                  disabled={props.loading}
                  onClick={props.onRefreshShareLink}
                  class="px-4 py-2 rounded-xl bg-[rgb(var(--color-primary))] hover:bg-[rgb(var(--color-primary-hover))]
                         text-sm text-white font-semibold
                         transition-all duration-150 ease
                         active:scale-[0.98]
                         disabled:opacity-70 disabled:cursor-not-allowed
                         focus:outline-none focus:ring-2 focus:ring-[rgb(var(--color-focus))] focus:ring-offset-2"
                >
                  更新并复制链接
                </button>
              </Show>
            </div>
          </div>
        </div>
      </Show>

      <Show when={showDeleteConfirm()}>
        <div
          class="fixed inset-0 z-[60] bg-black/20 backdrop-blur-sm animate-fade-in"
          onClick={() => setShowDeleteConfirm(false)}
        />
        <div class="fixed inset-0 z-[60] flex items-center justify-center p-4 pointer-events-none">
          <div
            class="glass-sm rounded-2xl p-6 max-w-sm w-full pointer-events-auto animate-fade-in"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 class="text-lg font-semibold text-[rgb(var(--color-text-primary))] mb-2">删除分享链接？</h3>
            <p class="text-sm text-[rgb(var(--color-text-secondary))] mb-5">
              删除后原链接将失效，确认继续吗？
            </p>
            <div class="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowDeleteConfirm(false)}
                class="px-4 py-2 rounded-xl bg-white/60 hover:bg-white/80 border border-white/30
                       text-sm text-[rgb(var(--color-text-primary))]
                       transition-all duration-150 ease
                       active:scale-[0.98]
                       focus:outline-none focus:ring-2 focus:ring-[rgb(var(--color-focus))] focus:ring-offset-2"
              >
                取消
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowDeleteConfirm(false);
                  props.onRevokeExistingLink();
                }}
                class="px-4 py-2 rounded-xl bg-[rgb(var(--color-primary))] hover:bg-[rgb(var(--color-primary-hover))]
                       text-sm text-white font-semibold
                       transition-all duration-150 ease
                       active:scale-[0.98]
                       focus:outline-none focus:ring-2 focus:ring-[rgb(var(--color-focus))] focus:ring-offset-2"
              >
                删除
              </button>
            </div>
          </div>
        </div>
      </Show>
    </>
  );
};

export default ShareDialog;

