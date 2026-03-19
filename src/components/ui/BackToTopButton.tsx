import type { Component } from 'solid-js';
import { Show } from 'solid-js';

interface BackToTopButtonProps {
  show: boolean;
  onClick: () => void;
  /** 自定义底部位置类，如 'bottom-6'、'bottom-20'，默认 bottom-6 */
  bottomClass?: string;
  /** 可选：额外 className */
  class?: string;
}

const BackToTopButton: Component<BackToTopButtonProps> = (props) => {
  const bottomCls = () => props.bottomClass || 'bottom-6';

  return (
    <Show when={props.show}>
      <button
        type="button"
        onClick={(e) => {
          props.onClick();
          e.currentTarget.blur();
        }}
        class={`fixed right-6 ${bottomCls()} z-30 w-12 h-12 rounded-full bg-white/90 shadow-lg border border-[rgb(var(--color-border))] flex items-center justify-center text-black hover:bg-white focus:outline-none focus:ring-2 focus:ring-[rgb(var(--color-focus))] ${
          props.class || ''
        }`}
        style={{ 'margin-bottom': 'env(safe-area-inset-bottom, 0)' }}
        aria-label="回到顶部"
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" class="text-black" aria-hidden="true">
          <path d="M12 4L2.76 20L21.24 20L12 4z" fill="currentColor" />
        </svg>
      </button>
    </Show>
  );
};

export default BackToTopButton;

