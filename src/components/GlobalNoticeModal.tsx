import type { Component } from 'solid-js';
import { Show } from 'solid-js';
import { noticeState, dismissGlobalNotice } from '../stores/globalNoticeStore';

const GlobalNoticeModal: Component = () => {
  const state = () => noticeState();

  return (
    <Show when={state().open}>
      <div
        class="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/20 backdrop-blur-sm animate-fade-in"
        role="dialog"
        aria-modal="true"
        aria-labelledby="global-notice-title"
        aria-describedby="global-notice-content"
      >
        <div
          class="w-full max-w-md rounded-2xl bg-[rgb(var(--color-bg-primary))] border border-[rgb(var(--color-border))] shadow-xl overflow-hidden animate-fade-in"
          onClick={(e) => e.stopPropagation()}
        >
          <div class="p-5 md:p-6">
            <h2
              id="global-notice-title"
              class="text-lg font-bold text-[rgb(var(--color-text-primary))] mb-3"
            >
              {state().title}
            </h2>
            <div
              id="global-notice-content"
              class="text-sm text-[rgb(var(--color-text-secondary))] whitespace-pre-wrap break-words mb-5 max-h-[60vh] overflow-y-auto"
            >
              {state().content}
            </div>
            <div class="flex justify-end">
              <button
                type="button"
                onClick={(e) => {
                  dismissGlobalNotice();
                  e.currentTarget.blur();
                }}
                class="px-4 py-2.5 rounded-xl bg-[rgb(var(--color-primary))] text-white text-sm font-medium
                       hover:bg-[rgb(var(--color-primary-hover))] active:scale-[0.98]
                       transition-all duration-150 ease
                       focus:outline-none focus:ring-2 focus:ring-[rgb(var(--color-focus))] focus:ring-offset-2"
              >
                我已知晓
              </button>
            </div>
          </div>
        </div>
      </div>
    </Show>
  );
};

export default GlobalNoticeModal;
