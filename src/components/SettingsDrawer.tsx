import type { Component } from 'solid-js';
import { Show, onMount, onCleanup } from 'solid-js';

interface SettingsDrawerProps {
  open: boolean;
  onClose: () => void;
  children?: import('solid-js').JSX.Element;
}

const SettingsDrawer: Component<SettingsDrawerProps> = (props) => {
  onMount(() => {
    const docEl = document.documentElement;
    const body = document.body;
    const prevDocOverflow = docEl.style.overflow;
    const prevBodyOverflow = body.style.overflow;
    docEl.style.overflow = 'hidden';
    body.style.overflow = 'hidden';

    onCleanup(() => {
      docEl.style.overflow = prevDocOverflow;
      body.style.overflow = prevBodyOverflow;
    });
  });

  return (
    <Show when={props.open}>
      <div
        class="fixed inset-0 z-50 bg-black/20 backdrop-blur-sm animate-fade-in"
        onClick={props.onClose}
        aria-hidden="true"
      />
      <div
        class="fixed bottom-0 left-0 right-0 z-50 max-h-[85vh] flex flex-col rounded-t-2xl glass-sm bg-[#f7f7f5] animate-fade-in"
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-drawer-title"
        onClick={(e) => e.stopPropagation()}
      >
        <header class="flex items-center justify-between shrink-0 px-4 py-3 border-b border-[rgb(var(--color-border-subtle))]">
          <h2
            id="settings-drawer-title"
            class="text-base font-semibold text-[rgb(var(--color-text-primary))]"
          >
            设置
          </h2>
          <button
            type="button"
            onClick={props.onClose}
            aria-label="关闭设置"
            class="p-2 rounded-lg text-[rgb(var(--color-text-secondary))] hover:bg-[rgb(var(--color-bg-tertiary))] focus:outline-none focus:ring-2 focus:ring-[rgb(var(--color-focus))]"
          >
            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </header>
        <div class="overflow-y-auto flex-1 px-4 py-4 min-h-0">
          {props.children}
        </div>
      </div>
    </Show>
  );
};

export default SettingsDrawer;
