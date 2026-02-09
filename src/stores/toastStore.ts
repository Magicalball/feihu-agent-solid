import { createStore, produce } from 'solid-js/store';
import { MAX_TOAST_DISPLAY_COUNT } from '../constants/limits';

export type ToastType = 'success' | 'error' | 'info' | 'warning';

export interface Toast {
  id: string;
  message: string;
  type: ToastType;
  duration?: number;
}

const [activeToasts, setActiveToasts] = createStore<Toast[]>([]);

const [pendingQueue, setPendingQueue] = createStore<Toast[]>([]);

const tryShowNextPendingToast = () => {
  if (pendingQueue.length > 0 && activeToasts.length < MAX_TOAST_DISPLAY_COUNT) {
    const nextToast = pendingQueue[0];
    
    // 从等待队列中移除
    setPendingQueue(produce((draft) => {
      draft.shift();
    }));
    
    // 加入活跃列表
    setActiveToasts(produce((draft) => {
      draft.push(nextToast);
    }));
    
    // 为新 toast 设置自动移除定时器
    if (nextToast.duration && nextToast.duration > 0) {
      setTimeout(() => {
        removeToast(nextToast.id);
      }, nextToast.duration);
    }
  }
};

/**
 * 显示 Toast 提示
 */
export const showToast = (message: string, type: ToastType = 'info', duration: number = 3000) => {
  const id = `${Date.now()}-${Math.random()}`;
  const toast: Toast = { id, message, type, duration };
  
  // 如果当前显示的 toast 数量未达到上限，直接显示
  if (activeToasts.length < MAX_TOAST_DISPLAY_COUNT) {
    setActiveToasts(produce((draft) => {
      draft.push(toast);
    }));
    
    // 自动移除
    if (duration > 0) {
      setTimeout(() => {
        removeToast(id);
      }, duration);
    }
  } else {
    // 否则加入等待队列
    setPendingQueue(produce((draft) => {
      draft.push(toast);
    }));
  }
  
  return id;
};

export const removeToast = (id: string) => {
  const index = activeToasts.findIndex(t => t.id === id);
  if (index !== -1) {
    setActiveToasts(produce((draft) => {
      draft.splice(index, 1);
    }));
    
    tryShowNextPendingToast();
  }
};

export const clearToasts = () => {
  setActiveToasts([]);
  setPendingQueue([]);
};

export const toasts = activeToasts;
