import type { Component } from 'solid-js';
import { Show, createEffect, createSignal, on } from 'solid-js';
import { TOAST_SESSION_NAME_EMPTY } from '../constants/copy';
import { showToast } from '../stores/toastStore';

type ShareDialogMode = 'initial' | 'exists';

interface ShareDialogProps {
  open: boolean;
  mode: ShareDialogMode;
  loading?: boolean;
  existingPublicUrl?: string;
  /** initial 模式下展示并可修改的会话名称 */
  sessionName?: string;
  /** initial 模式下当前会话 id，用于修改名称 */
  sessionId?: string | null;
  /** 修改会话名称回调，修改的即会话名称（侧边栏同源） */
  onRenameSession?: (sessionId: string, name: string) => Promise<void>;
  onClose: () => void;
  onCopyShareLink: () => void;
  onRefreshShareLink: () => void;
  onRevokeExistingLink: () => void;
}

const DISPLAY_NAME_PLACEHOLDER = '未命名会话';
const SESSION_NAME_MAX_LENGTH = 50;

const ShareDialog: Component<ShareDialogProps> = (props) => {
  const [showDeleteConfirm, setShowDeleteConfirm] = createSignal(false);
  const [isEditingName, setIsEditingName] = createSignal(false);
  const [renameDraft, setRenameDraft] = createSignal('');

  const displayName = () => (props.sessionName?.trim() || DISPLAY_NAME_PLACEHOLDER);
  const canRename = () => !!props.sessionId && typeof props.onRenameSession === 'function';

  const startRename = () => {
    setRenameDraft(displayName() === DISPLAY_NAME_PLACEHOLDER ? '' : (props.sessionName ?? ''));
    setIsEditingName(true);
  };

  const commitRename = async () => {
    const trimmed = renameDraft().trim();
    if (trimmed.length === 0) {
      showToast(TOAST_SESSION_NAME_EMPTY, 'warning', 2000);
      return;
    }
    if (trimmed.length > SESSION_NAME_MAX_LENGTH) return;
    const sid = props.sessionId;
    if (!sid || !props.onRenameSession) return;
    try {
      await props.onRenameSession(sid, trimmed);
      setIsEditingName(false);
      setRenameDraft('');
    } catch {
      // 错误已在 updateSessionName 内 toast
    }
  };

  const cancelRename = () => {
    setIsEditingName(false);
    setRenameDraft('');
  };

  /** 若正在编辑名称，则先清空草稿并退出编辑（不保存）；不阻断后续逻辑 */
  const resetRenameState = () => {
    if (isEditingName()) cancelRename();
  };

  // 关闭/重开弹窗时，清空未确认的草稿；默认“不确定”即取消
  createEffect(
    on(
      () => props.open,
      (open) => {
        if (!open) {
          setShowDeleteConfirm(false);
          cancelRename();
        }
      }
    )
  );

  return (
    <>
      <Show when={props.open}>
        <div
          class="fixed inset-0 z-50 bg-black/20 backdrop-blur-sm animate-fade-in"
          onClick={() => {
            resetRenameState();
            props.onClose();
          }}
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
                <>
                  <Show when={props.mode === 'initial'}>
                    <div class="mb-4">
                      <Show
                        when={!isEditingName()}
                        fallback={
                          <div class="flex flex-col gap-2">
                            <input
                              type="text"
                              value={renameDraft()}
                              onInput={(e) => setRenameDraft((e.target as HTMLInputElement).value)}
                              maxLength={SESSION_NAME_MAX_LENGTH}
                              placeholder={DISPLAY_NAME_PLACEHOLDER}
                              class="w-full px-3 py-2 rounded-lg border border-[rgb(var(--color-border-subtle))] bg-[rgb(var(--color-bg-primary))] text-sm text-[rgb(var(--color-text-primary))] placeholder:text-[rgb(var(--color-text-tertiary))] focus:outline-none focus:ring-2 focus:ring-[rgb(var(--color-focus))]"
                            />
                            <div class="flex justify-end gap-2">
                              <button
                                type="button"
                                onClick={cancelRename}
                                class="px-3 py-1.5 text-sm rounded-lg border border-[rgb(var(--color-border-subtle))] text-[rgb(var(--color-text-secondary))] hover:bg-[rgb(var(--color-bg-tertiary))] focus:outline-none focus:ring-2 focus:ring-[rgb(var(--color-focus))]"
                              >
                                取消
                              </button>
                              <button
                                type="button"
                                onClick={commitRename}
                                disabled={!renameDraft().trim()}
                                class="px-3 py-1.5 text-sm rounded-lg bg-[rgb(var(--color-primary))] text-white disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-[rgb(var(--color-focus))]"
                              >
                                确定
                              </button>
                            </div>
                          </div>
                        }
                      >
                        <div class="flex items-center justify-between gap-3">
                          <span class="text-sm text-[rgb(var(--color-text-primary))] truncate min-w-0 flex-1">
                            {displayName()}
                          </span>
                          <Show when={canRename()}>
                            <button
                              type="button"
                              onClick={startRename}
                              class="shrink-0 px-3 py-1.5 text-sm rounded-lg border border-[rgb(var(--color-border-subtle))] text-[rgb(var(--color-text-secondary))] hover:bg-[rgb(var(--color-bg-tertiary))] focus:outline-none focus:ring-2 focus:ring-[rgb(var(--color-focus))]"
                            >
                              修改名称
                            </button>
                          </Show>
                        </div>
                      </Show>
                    </div>
                  </Show>
                  <p class="text-sm text-[rgb(var(--color-text-secondary))] mb-5 leading-relaxed">
                    创建链接后发送的消息不会被共享。具有 URL 的用户将能够查看共享对话。
                  </p>
                </>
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
                  onClick={() => {
                    resetRenameState();
                    setShowDeleteConfirm(true);
                  }}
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
                onClick={() => {
                  resetRenameState();
                  props.onClose();
                }}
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
                    onClick={() => {
                      resetRenameState();
                      props.onCopyShareLink();
                    }}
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
                  onClick={() => {
                    resetRenameState();
                    props.onRefreshShareLink();
                  }}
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

