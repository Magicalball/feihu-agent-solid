import type { Component } from 'solid-js';
import { Show, createSignal } from 'solid-js';
import type { UserProfile } from '../../types/auth';
import { TOAST_SESSION_NAME_EMPTY } from '../../constants/copy';
import { showToast } from '../../stores/toastStore';

const NICKNAME_MAX_LENGTH = 50;
const DISPLAY_NAME_PLACEHOLDER = '未命名';

interface AccountSectionProps {
  profile: UserProfile | null;
  onUpdateName?: (nickname: string) => Promise<void>;
}

const AccountSection: Component<AccountSectionProps> = (props) => {
  const [isEditingName, setIsEditingName] = createSignal(false);
  const [nameDraft, setNameDraft] = createSignal('');

  /** 用于展示和编辑的昵称（仅 nickname，不含 username 回退） */
  const nicknameDisplay = () =>
    props.profile?.nickname?.trim() ?? '';

  const startEdit = () => {
    setNameDraft(nicknameDisplay() || '');
    setIsEditingName(true);
  };

  const commitEdit = async () => {
    const trimmed = nameDraft().trim();
    if (trimmed.length === 0) {
      showToast(TOAST_SESSION_NAME_EMPTY, 'warning', 2000);
      return;
    }
    if (trimmed.length > NICKNAME_MAX_LENGTH) return;
    if (props.onUpdateName) {
      try {
        await props.onUpdateName(trimmed);
        setIsEditingName(false);
        setNameDraft('');
      } catch {
        // 错误在 onUpdateName 内 toast
      }
    } else {
      showToast('名称已更新', 'success', 2000);
      setIsEditingName(false);
      setNameDraft('');
    }
  };

  const cancelEdit = () => {
    setIsEditingName(false);
    setNameDraft('');
  };

  return (
    <section class="space-y-3">
      <h3 class="text-sm font-semibold text-[rgb(var(--color-text-primary))]">账户</h3>
      <Show
        when={props.profile}
        fallback={
          <p class="text-sm text-[rgb(var(--color-text-tertiary))]">请先登录</p>
        }
      >
        <div class="rounded-lg border border-[rgb(var(--color-border-subtle))] p-4 space-y-4">
          <div class="flex items-center gap-3">
            <Show
              when={props.profile!.avatarUrl}
              fallback={
                <div
                  class="w-12 h-12 rounded-full bg-[rgb(var(--color-bg-tertiary))] flex items-center justify-center shrink-0 text-[rgb(var(--color-text-tertiary))] text-lg"
                  aria-hidden
                >
                  {(props.profile!.nickname || props.profile!.username || '?').charAt(0).toUpperCase()}
                </div>
              }
            >
              <img
                src={props.profile!.avatarUrl!}
                alt=""
                class="w-12 h-12 rounded-full object-cover shrink-0"
              />
            </Show>
            <div class="flex-1 min-w-0">
              <div class="text-xs text-[rgb(var(--color-text-tertiary))] mb-1">昵称</div>
              <Show
                when={!isEditingName()}
                fallback={
                  <div class="space-y-2">
                    <input
                      type="text"
                      value={nameDraft()}
                      onInput={(e) => setNameDraft((e.target as HTMLInputElement).value)}
                      maxLength={NICKNAME_MAX_LENGTH}
                      placeholder={DISPLAY_NAME_PLACEHOLDER}
                      class="w-full px-3 py-2 rounded-lg border border-[rgb(var(--color-border-subtle))] bg-[rgb(var(--color-bg-primary))] text-sm text-[rgb(var(--color-text-primary))] placeholder:text-[rgb(var(--color-text-tertiary))] focus:outline-none focus:ring-2 focus:ring-[rgb(var(--color-focus))]"
                    />
                    <div class="flex gap-2">
                      <button
                        type="button"
                        onClick={cancelEdit}
                        class="px-3 py-1.5 text-sm rounded-lg border border-[rgb(var(--color-border-subtle))] text-[rgb(var(--color-text-secondary))] hover:bg-[rgb(var(--color-bg-tertiary))] focus:outline-none focus:ring-2 focus:ring-[rgb(var(--color-focus))]"
                      >
                        取消
                      </button>
                      <button
                        type="button"
                        onClick={commitEdit}
                        disabled={!nameDraft().trim()}
                        class="px-3 py-1.5 text-sm rounded-lg bg-[rgb(var(--color-primary))] text-white disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-[rgb(var(--color-focus))]"
                      >
                        确定
                      </button>
                    </div>
                  </div>
                }
              >
                <div class="flex items-center justify-between gap-2">
                  <span class="text-sm font-medium text-[rgb(var(--color-text-primary))] truncate">
                    {nicknameDisplay() || DISPLAY_NAME_PLACEHOLDER}
                  </span>
                  <button
                    type="button"
                    onClick={startEdit}
                    class="shrink-0 px-2 py-1 text-xs rounded border border-[rgb(var(--color-border-subtle))] text-[rgb(var(--color-text-secondary))] hover:bg-[rgb(var(--color-bg-tertiary))] focus:outline-none focus:ring-2 focus:ring-[rgb(var(--color-focus))]"
                  >
                    修改
                  </button>
                </div>
              </Show>
            </div>
          </div>
          <div class="space-y-1.5 border-t border-[rgb(var(--color-border-subtle))] pt-3 text-sm text-[rgb(var(--color-text-secondary))]">
            <div class="flex items-start gap-2">
              <span class="shrink-0">UID：</span>
              <span class="break-all break-words leading-relaxed max-w-full">
                {props.profile!.username}
              </span>
            </div>
            <div class="flex items-start gap-2">
              <span class="shrink-0">邮箱：</span>
              <span class="break-all break-words leading-relaxed max-w-full">
                {props.profile!.email}
              </span>
            </div>
          </div>
        </div>
      </Show>
    </section>
  );
};

export default AccountSection;
