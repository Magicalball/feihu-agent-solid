import { createSignal } from 'solid-js';

export type ToastType = 'success' | 'error' | 'info' | 'warning';

export interface Toast {
  id: string;
  message: string;
  type: ToastType;
  duration?: number;
}

const [toasts, setToasts] = createSignal<Toast[]>([]);

/**
 * 显示 Toast 提示
 */
export const showToast = (message: string, type: ToastType = 'info', duration: number = 3000) => {
  const id = `${Date.now()}-${Math.random()}`;
  const toast: Toast = { id, message, type, duration };
  
  setToasts(prev => [...prev, toast]);
  
  // 自动移除
  if (duration > 0) {
    setTimeout(() => {
      removeToast(id);
    }, duration);
  }
  
  return id;
};

/**
 * 移除 Toast
 */
export const removeToast = (id: string) => {
  setToasts(prev => prev.filter(t => t.id !== id));
};

/**
 * 清除所有 Toast
 */
export const clearToasts = () => {
  setToasts([]);
};

export { toasts };

