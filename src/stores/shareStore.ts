import { createSignal } from 'solid-js';
import { getCurrentMessages } from './chatStore';
import { showLogin, userProfile } from './appStore';
import { currentSession } from './sessionStore';
import { showToast } from './toastStore';
import {
  TOAST_COPY_FAILED,
  TOAST_SHARE_CREATE_FAILED,
  TOAST_SHARE_LINK_COPIED,
  TOAST_SHARE_LOGIN_REQUIRED,
  TOAST_SHARE_NO_SESSION,
  TOAST_SHARE_NOT_FOUND,
  TOAST_SHARE_REVOKED,
  TOAST_SHARE_UPDATE_FAILED,
} from '../constants/copy';
import {
  buildShareViewUrl,
  createShare,
  findMyShareByConversationTurn,
  findMyShareByConversationId,
  revokeShare,
  ShareApiError,
} from '../services/shareService';
import type { ShareSnapshot } from '../types/share';
import {
  getEditDecisionsForMessage,
  buildResolvedContentWithColorMarkers,
} from '../utils/shareContentResolver';

export const [isShareDialogOpen, setIsShareDialogOpen] = createSignal(false);
export const [shareDialogMode, setShareDialogMode] = createSignal<'initial' | 'exists'>('initial');
export const [isShareDialogLoading, setIsShareDialogLoading] = createSignal(false);
export const [existingShare, setExistingShare] = createSignal<ShareSnapshot | null>(null);
const [shareTargetAssistantMessageId, setShareTargetAssistantMessageId] = createSignal<string | null>(null);

const getActiveConversationId = (): number | null => {
  const sid = currentSession()?.id;
  if (!sid) return null;
  const n = Number(sid);
  if (!Number.isFinite(n)) return null;
  return n;
};

const buildSnapshotContent = (): string => {
  const snapshot = {
    version: 1,
    title: currentSession()?.name || '会话分享',
    sessionCreatedAt: currentSession()?.createdAt,
    messages: getCurrentMessages().map((item) => {
      const editDecisions = getEditDecisionsForMessage(item.content, item.id);
      const resolvedContent = buildResolvedContentWithColorMarkers(item.content, editDecisions);
      return {
        role: item.role,
        content: item.content,
        reasoningContent: item.reasoningContent || '',
        timestamp: item.timestamp,
        ...(editDecisions.length > 0 && { editDecisions }),
        ...(resolvedContent != null && { resolvedContent }),
      };
    }),
  };
  return JSON.stringify(snapshot);
};

const buildSnapshotContentForTurn = (targetAssistantMessageId: string): string => {
  const messages = getCurrentMessages();
  const assistantIndex = messages.findIndex(
    (m) => m.role === 'assistant' && m.id === targetAssistantMessageId
  );
  if (assistantIndex < 0) return buildSnapshotContent();

  let userMessage = null as (typeof messages)[number] | null;
  for (let i = assistantIndex - 1; i >= 0; i -= 1) {
    if (messages[i].role === 'user') {
      userMessage = messages[i];
      break;
    }
  }

  const assistantMessage = messages[assistantIndex];
  const picked = [userMessage, assistantMessage].filter(Boolean) as Array<(typeof messages)[number]>;

  const snapshot = {
    version: 1,
    title: currentSession()?.name || '会话分享',
    sessionCreatedAt: currentSession()?.createdAt,
    messages: picked.map((item) => {
      const editDecisions = getEditDecisionsForMessage(item.content, item.id);
      const resolvedContent = buildResolvedContentWithColorMarkers(item.content, editDecisions);
      return {
        role: item.role,
        content: item.content,
        reasoningContent: item.reasoningContent || '',
        timestamp: item.timestamp,
        ...(item.role === 'user' &&
          item.attachedFileNames?.length && { attachedFileNames: item.attachedFileNames }),
        ...(editDecisions.length > 0 && { editDecisions }),
        ...(resolvedContent != null && { resolvedContent }),
      };
    }),
  };
  return JSON.stringify(snapshot);
};

const copyText = async (text: string): Promise<boolean> => {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch (error) {
    console.error('复制失败:', error);
    showToast(TOAST_COPY_FAILED, 'error', 2000);
    return false;
  }
};

export const closeShareDialog = (): void => {
  setIsShareDialogOpen(false);
};

export const existingShareViewUrl = (): string | undefined => {
  const share = existingShare();
  if (!share) return undefined;
  return buildShareViewUrl(share);
};

export const openShareDialog = async (targetAssistantMessageId?: string): Promise<void> => {
  if (!userProfile()) {
    showToast(TOAST_SHARE_LOGIN_REQUIRED, 'info', 2500);
    showLogin();
    return;
  }
  const conversationId = getActiveConversationId();
  if (!conversationId) {
    showToast(TOAST_SHARE_NO_SESSION, 'warning', 2500);
    return;
  }

  setShareTargetAssistantMessageId(targetAssistantMessageId ?? null);
  setIsShareDialogOpen(true);
  setIsShareDialogLoading(true);
  try {
    const targetId = targetAssistantMessageId ?? null;
    const found = targetId
      ? await findMyShareByConversationTurn(conversationId, targetId)
      : await findMyShareByConversationId(conversationId);
    setExistingShare(found);
    setShareDialogMode(found ? 'exists' : 'initial');
  } catch (error) {
    console.error('加载分享状态失败:', error);
    setExistingShare(null);
    setShareDialogMode('initial');
  } finally {
    setIsShareDialogLoading(false);
  }
};

export const createAndCopyShareLink = async (): Promise<void> => {
  const conversationId = getActiveConversationId();
  if (!conversationId) {
    showToast(TOAST_SHARE_NO_SESSION, 'warning', 2500);
    return;
  }
  const targetId = shareTargetAssistantMessageId();
  if (!targetId) {
    showToast(TOAST_SHARE_NO_SESSION, 'warning', 2500);
    return;
  }
  setIsShareDialogLoading(true);
  try {
    const share = await createShare({
      conversationId,
      turnId: targetId,
      title: currentSession()?.name || '会话分享',
      snapshotContent: buildSnapshotContentForTurn(targetId),
    });
    const copied = await copyText(buildShareViewUrl(share));
    if (copied) showToast(TOAST_SHARE_LINK_COPIED, 'success', 2000);
    setExistingShare(share);
    setShareDialogMode('exists');
    setIsShareDialogOpen(false);
  } catch (error) {
    if (error instanceof ShareApiError && error.code === 409 && error.errorCode === 'SHARE_ALREADY_EXISTS') {
      const found = await findMyShareByConversationTurn(conversationId, targetId);
      setExistingShare(found);
      setShareDialogMode('exists');
      return;
    }
    console.error('创建分享链接失败:', error);
    showToast(TOAST_SHARE_CREATE_FAILED, 'error', 2500);
  } finally {
    setIsShareDialogLoading(false);
  }
};

export const revokeExistingShareLink = async (): Promise<void> => {
  const share = existingShare();
  if (!share) {
    showToast(TOAST_SHARE_NOT_FOUND, 'warning', 2500);
    return;
  }
  setIsShareDialogLoading(true);
  try {
    await revokeShare(share.id);
    setExistingShare(null);
    setShareDialogMode('initial');
    showToast(TOAST_SHARE_REVOKED, 'success', 2000);
  } catch (error) {
    console.error('删除分享链接失败:', error);
    showToast(TOAST_SHARE_UPDATE_FAILED, 'error', 2500);
  } finally {
    setIsShareDialogLoading(false);
  }
};

export const refreshAndCopyShareLink = async (): Promise<void> => {
  const conversationId = getActiveConversationId();
  if (!conversationId) {
    showToast(TOAST_SHARE_NO_SESSION, 'warning', 2500);
    return;
  }
  const targetId = shareTargetAssistantMessageId();
  if (!targetId) {
    showToast(TOAST_SHARE_NO_SESSION, 'warning', 2500);
    return;
  }
  const oldShare = existingShare();
  if (!oldShare) {
    await createAndCopyShareLink();
    return;
  }
  setIsShareDialogLoading(true);
  try {
    await revokeShare(oldShare.id);
    const newShare = await createShare({
      conversationId,
      turnId: targetId,
      title: currentSession()?.name || '会话分享',
      snapshotContent: buildSnapshotContentForTurn(targetId),
    });
    const copied = await copyText(buildShareViewUrl(newShare));
    if (copied) showToast(TOAST_SHARE_LINK_COPIED, 'success', 2000);
    setExistingShare(newShare);
    setShareDialogMode('exists');
    setIsShareDialogOpen(false);
  } catch (error) {
    console.error('更新分享链接失败:', error);
    showToast(TOAST_SHARE_UPDATE_FAILED, 'error', 2500);
  } finally {
    setIsShareDialogLoading(false);
  }
};

