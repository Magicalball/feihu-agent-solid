/**
 * 全局通知弹窗：按需展示，支持紧急（仅当次会话）与普通（持久不展示）两种关闭逻辑。
 */
import { createSignal } from 'solid-js';
import { getGlobalNoticeDismissedKey } from '../constants/storage';

export type GlobalNoticeMode = 'urgent' | 'normal';

export interface GlobalNoticeOptions {
  /** 弹窗标题（加粗展示） */
  title: string;
  /** 正文内容（支持纯文本，如需富文本可后续扩展） */
  content: string;
  /**
   * 显示逻辑：
   * - urgent：点击「我已知晓」后本次会话不再显示，刷新页面后会再次出现
   * - normal：点击后持久记录，刷新页面也不再显示，除非清除全部缓存
   */
  mode: GlobalNoticeMode;
  /**
   * 通知唯一 id。normal 模式必填，用于持久化「已关闭」标记；
   * urgent 可省略。
   */
  id: string;
}

interface NoticeState {
  open: boolean;
  title: string;
  content: string;
  mode: GlobalNoticeMode;
  id: string;
}

const [noticeState, setNoticeState] = createSignal<NoticeState>({
  open: false,
  title: '',
  content: '',
  mode: 'urgent',
  id: '',
});

export { noticeState };

function isDismissed(noticeId: string): boolean {
  try {
    return localStorage.getItem(getGlobalNoticeDismissedKey(noticeId)) === '1';
  } catch {
    return false;
  }
}

function setDismissed(noticeId: string): void {
  try {
    localStorage.setItem(getGlobalNoticeDismissedKey(noticeId), '1');
  } catch {
    // ignore
  }
}

/**
 * 打开全局通知弹窗。
 * normal 模式下若该 id 已标记为已关闭，则不会打开。
 */
export function showGlobalNotice(options: GlobalNoticeOptions): void {
  const { title, content, mode, id } = options;
  if (mode === 'normal' && isDismissed(id)) {
    return;
  }
  setNoticeState({
    open: true,
    title,
    content,
    mode,
    id,
  });
}

/**
 * 用户点击「我已知晓」时调用：关闭弹窗，normal 模式下写入持久化。
 */
export function dismissGlobalNotice(): void {
  const state = noticeState();
  if (state.mode === 'normal' && state.id) {
    setDismissed(state.id);
  }
  setNoticeState((prev) => ({ ...prev, open: false }));
}

