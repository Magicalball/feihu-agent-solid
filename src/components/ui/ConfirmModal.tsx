import type { Component } from 'solid-js';
import { Show } from 'solid-js';
import { Portal } from 'solid-js/web';
import type { JSX } from 'solid-js';

export interface ConfirmModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description: string | JSX.Element;
  cancelLabel?: string;
  confirmLabel: string;
  onConfirm: () => void;
  variant?: 'primary' | 'danger';
  zIndex?: number;
  maxWidth?: string;
}

const ConfirmModal: Component<ConfirmModalProps> = (props) => {
  const z = () => props.zIndex ?? 50;
  const maxW = () => props.maxWidth ?? 'max-w-sm';
  const cancelLabel = () => props.cancelLabel ?? '取消';
  const variant = () => props.variant ?? 'primary';
  const isDanger = () => variant() === 'danger';

  return (
    <Show when={props.open}>
      <Portal>
        <div
          class="fixed inset-0 bg-black/20 backdrop-blur-sm animate-fade-in"
          style={{ 'z-index': z() }}
          onClick={props.onClose}
          role="presentation"
        />
        <div
          class="fixed inset-0 flex items-center justify-center p-4 pointer-events-none"
          style={{ 'z-index': z() }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirm-modal-title"
            class={`glass-sm rounded-2xl p-6 w-full pointer-events-auto animate-fade-in ${maxW()}`}
            onClick={(e) => e.stopPropagation()}
          >
            <h3
              id="confirm-modal-title"
              class="text-lg font-semibold text-[rgb(var(--color-text-primary))] mb-2"
            >
              {props.title}
            </h3>
            <div class="text-sm text-[rgb(var(--color-text-secondary))] mb-5 leading-relaxed">
              {typeof props.description === 'string' ? (
                <p>{props.description}</p>
              ) : (
                props.description
              )}
            </div>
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
                {cancelLabel()}
              </button>
              <button
                type="button"
                onClick={props.onConfirm}
                class={
                  isDanger()
                    ? 'px-4 py-2 rounded-xl bg-red-500 hover:bg-red-600 text-sm text-white font-semibold transition-all duration-150 ease active:scale-[0.98] focus:outline-none focus:ring-2 focus:ring-red-500/50 focus:ring-offset-2'
                    : 'px-4 py-2 rounded-xl bg-[rgb(var(--color-primary))] hover:bg-[rgb(var(--color-primary-hover))] text-sm text-white font-semibold transition-all duration-150 ease active:scale-[0.98] focus:outline-none focus:ring-2 focus:ring-[rgb(var(--color-focus))] focus:ring-offset-2'
                }
              >
                {props.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      </Portal>
    </Show>
  );
};

export default ConfirmModal;
