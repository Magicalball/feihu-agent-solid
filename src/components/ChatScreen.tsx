import type { Component } from 'solid-js';
import { createSignal, onMount, Show, createMemo, For, onCleanup } from 'solid-js';
import { Dynamic } from 'solid-js/web';
import { FiX } from 'solid-icons/fi';
import MessageList from './MessageList';
import ChatInput from './ChatInput';
import { getCurrentMessages } from '../stores/chatStore';
import SessionSidebar from './SessionSidebar';
import { clearCurrentSessionMessages, currentSession, initializeSessions, updateSessionName } from '../stores/sessionStore';
import {
  agents,
  selectAgent,
  selectedAgent
} from '../stores/agentStore';
import { updateCurrentSessionAgentId } from '../stores/sessionStore';
import ShareDialog from './ShareDialog';
import SettingsPanel from './SettingsPanel';
import DocumentSearchView from './DocumentSearchView';
import {
  closeShareDialog,
  createAndCopyShareLink,
  existingShareViewUrl,
  isShareDialogLoading,
  isShareDialogOpen,
  openShareDialog,
  refreshAndCopyShareLink,
  revokeExistingShareLink,
  shareDialogMode,
} from '../stores/shareStore';
import { isDocumentSearchViewOpen, setDocumentSearchViewOpen } from '../stores/appStore';
import ConfirmModal from './ui/ConfirmModal';
import { CONFIRM_CLEAR_SESSION, TOAST_SESSION_CLEARED } from '../constants/copy';
import { showToast } from '../stores/toastStore';

const ChatScreen: Component = () => {
  const [isInputVisible, setIsInputVisible] = createSignal(false);
  const [isAgentModalOpen, setIsAgentModalOpen] = createSignal(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = createSignal(false);
  const [isSmallScreen, setIsSmallScreen] = createSignal(false);
  const [isSettingsOpen, setIsSettingsOpen] = createSignal(false);
  const [showClearSessionConfirm, setShowClearSessionConfirm] = createSignal(false);

  // 检查消息是否存在（响应式）
  const hasMessages = createMemo(() => getCurrentMessages().length > 0);

  onMount(() => {
    // 初始化会话（游客模式）
    initializeSessions();

    // 响应式：md 及以上默认展开，中小尺寸默认收起（缩到小尺寸）
    const applyResponsiveDefault = () => {
      const isMdUp = window.innerWidth >= 768;
      setIsSidebarCollapsed(!isMdUp);
    };

    // 检测小尺寸屏幕
    const checkScreenSize = () => {
      setIsSmallScreen(window.innerWidth < 768);
    };

    applyResponsiveDefault();
    checkScreenSize();

    const handleResize = () => {
      checkScreenSize();
      applyResponsiveDefault();
    };

    window.addEventListener('resize', handleResize);

    setTimeout(() => {
      setIsInputVisible(true);
    }, 100);

    onCleanup(() => {
      window.removeEventListener('resize', handleResize);
    });
  });

  const handleAgentSelectClick = () => {
    setIsAgentModalOpen(true);
  };

  const handleAgentSelect = async (agentId: string) => {
    setIsAgentModalOpen(false);
    await selectAgent(agentId);
    updateCurrentSessionAgentId(agentId);
  };

  const handleBackdropClick = () => {
    setIsAgentModalOpen(false);
  };

  return (
    <div class="flex h-screen-safe bg-[rgb(var(--color-bg-secondary))] overflow-hidden">
      {/* 小尺寸下的背景遮罩 - 仅展开时显示 */}
      <Show when={isSmallScreen() && !isSidebarCollapsed()}>
        <div
          class="fixed inset-0 z-40 bg-black/20 backdrop-blur-sm animate-fade-in"
          onClick={() => setIsSidebarCollapsed(true)}
        />
      </Show>

      {/* 小尺寸：底层固定80px侧边栏（始终存在，占用文档流） */}
      <Show when={isSmallScreen()}>
        <SessionSidebar
          isCollapsed={true}
          isSmallScreen={true}
          onToggleCollapse={() => setIsSidebarCollapsed(!isSidebarCollapsed())}
          onAgentSelectClick={handleAgentSelectClick}
          onDocumentSearchClick={() => setDocumentSearchViewOpen(true)}
          isDocumentSearchActive={isDocumentSearchViewOpen()}
          onLeaveDocumentSearch={() => setDocumentSearchViewOpen(false)}
          onSettings={() => setIsSettingsOpen(true)}
        />
      </Show>

      {/* 小尺寸：顶层悬浮300px侧边栏（展开时显示，覆盖在底层之上） */}
      <Show when={isSmallScreen() && !isSidebarCollapsed()}>
        <SessionSidebar
          isCollapsed={false}
          isSmallScreen={true}
          onToggleCollapse={() => setIsSidebarCollapsed(!isSidebarCollapsed())}
          onAgentSelectClick={handleAgentSelectClick}
          onDocumentSearchClick={() => setDocumentSearchViewOpen(true)}
          isDocumentSearchActive={isDocumentSearchViewOpen()}
          onLeaveDocumentSearch={() => setDocumentSearchViewOpen(false)}
          onSettings={() => setIsSettingsOpen(true)}
        />
      </Show>

      {/* 大尺寸：正常侧边栏 */}
      <Show when={!isSmallScreen()}>
        <SessionSidebar
          isCollapsed={isSidebarCollapsed()}
          isSmallScreen={false}
          onToggleCollapse={() => setIsSidebarCollapsed(!isSidebarCollapsed())}
          onAgentSelectClick={handleAgentSelectClick}
          onDocumentSearchClick={() => setDocumentSearchViewOpen(true)}
          isDocumentSearchActive={isDocumentSearchViewOpen()}
          onLeaveDocumentSearch={() => setDocumentSearchViewOpen(false)}
          onSettings={() => setIsSettingsOpen(true)}
        />
      </Show>

      {/* Agent 选择弹窗 */}
      <Show when={isAgentModalOpen()}>
        {/* 背景遮罩 - 点击关闭 */}
        <div
          class="fixed inset-0 z-50 bg-black/20 backdrop-blur-sm animate-fade-in"
          onClick={handleBackdropClick}
        />
        {/* 弹窗内容 */}
        <div class="fixed inset-0 z-50 flex items-center justify-center p-4 pointer-events-none">
          <div
            class="glass-sm rounded-2xl p-6 md:p-8 max-w-2xl w-full pointer-events-auto animate-fade-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div class="flex items-center justify-between mb-6 md:mb-8">
              <h2 class="text-xl md:text-2xl font-semibold text-[rgb(var(--color-text-primary))]">
                请选择功能
              </h2>
              <button
                type="button"
                onClick={(e) => {
                  handleBackdropClick();
                  e.currentTarget.blur();
                }}
                class="w-8 h-8 rounded-lg flex items-center justify-center
                       text-[rgb(var(--color-text-secondary))]
                       hover:bg-white/20 active:bg-white/30
                       transition-all duration-150 ease
                       focus:outline-none focus:ring-2 focus:ring-[rgb(var(--color-focus))] focus:ring-offset-2"
                aria-label="关闭"
              >
                <FiX class="w-5 h-5" />
              </button>
            </div>
            <div class="grid grid-cols-1 gap-4 md:gap-5">
              <For each={agents}>
                {(agent) => (
                  <div
                    onClick={() => handleAgentSelect(agent.id)}
                    class={`bg-white/60 backdrop-blur-sm rounded-xl 
                            p-5 md:p-6 cursor-pointer 
                            hover:bg-white/80
                            transition-all duration-150 ease
                            hover:scale-[1.01] active:scale-[0.99]
                            select-none 
                            border border-transparent
                            hover:border-gray-300
                            ${selectedAgent()?.id === agent.id ? 'ring-2 ring-[rgb(var(--color-primary))] border-[rgb(var(--color-primary))]/30' : ''}`}
                  >
                    <div class="flex items-start gap-4 md:gap-5">
                      <div class="w-12 h-12 md:w-14 md:h-14 bg-white/50 backdrop-blur-sm rounded-xl 
                                 flex items-center justify-center shrink-0 border border-white/20">
                        <Dynamic component={agent.icon} class="w-6 h-6 md:w-7 md:h-7 text-[rgb(var(--color-text-secondary))]" />
                      </div>
                      <div class="flex-1 min-w-0">
                        <h3 class="text-lg md:text-xl font-semibold text-[rgb(var(--color-text-primary))] mb-1.5 md:mb-2">
                          {agent.title}
                        </h3>
                        <p class="text-sm md:text-base text-[rgb(var(--color-text-secondary))] leading-relaxed">
                          {agent.description}
                        </p>
                      </div>
                    </div>
                  </div>
                )}
              </For>
            </div>
          </div>
        </div>
      </Show>

      {/* 主内容区域：内容层铺满 + 输入栏绝对定位叠在底部，消息可滚动到输入条后面 */}
      <div class="flex-1 flex flex-col min-w-0 min-h-0">
        <div class="relative flex-1 min-h-0 overflow-hidden">
          {/* 文档检索视图：始终挂载，仅用 hidden 切换显示，避免卸载导致后台任务被 abort */}
          <div class={`absolute inset-0 flex flex-col overflow-hidden ${!isDocumentSearchViewOpen() ? 'hidden' : ''}`}>
            <DocumentSearchView onClose={() => setDocumentSearchViewOpen(false)} />
          </div>
          {/* 聊天内容层：始终挂载，仅用 hidden 切换显示，切到文档检索时不断开进行中的任务 */}
          <div class={`absolute inset-0 flex flex-col ${isDocumentSearchViewOpen() ? 'hidden' : ''}`}>
            <Show when={!hasMessages()}>
              <div class="flex flex-col items-center justify-center flex-1 pb-[calc(7rem+max(0.5rem,env(safe-area-inset-bottom)))] sm:pb-[calc(8rem+env(safe-area-inset-bottom))] md:pb-[calc(10rem+env(safe-area-inset-bottom))] px-3 sm:px-4 select-none">
                <h1 class="text-2xl sm:text-4xl md:text-6xl font-light text-[rgb(var(--color-text-primary))] tracking-tight text-center max-w-2xl leading-tight select-text">
                  What can I do for you?
                </h1>
              </div>
            </Show>
            <Show when={hasMessages()}>
              <MessageList
              onShareSession={openShareDialog}
              onClearSession={() => setShowClearSessionConfirm(true)}
            />
            </Show>
          </div>
          {/* 输入栏叠在底部（文档检索时用上层 hidden 隐藏，不卸载） */}
          <div class={`absolute bottom-0 left-0 right-0 z-[1] pointer-events-none pl-3 pr-3 pb-3 ${isDocumentSearchViewOpen() ? 'hidden' : ''}`}>
            <div class="pointer-events-auto w-full">
              <ChatInput
                isVisible={isInputVisible()}
                onOpenAgentSelect={() => setIsAgentModalOpen(true)}
              />
            </div>
          </div>
        </div>
      </div>
      <ShareDialog
        open={isShareDialogOpen()}
        mode={shareDialogMode()}
        loading={isShareDialogLoading()}
        existingPublicUrl={existingShareViewUrl()}
        sessionName={currentSession()?.name ?? ''}
        sessionId={currentSession()?.id ?? null}
        onRenameSession={async (sessionId, name) => {
          await updateSessionName(sessionId, name);
        }}
        onClose={closeShareDialog}
        onCopyShareLink={createAndCopyShareLink}
        onRefreshShareLink={refreshAndCopyShareLink}
        onRevokeExistingLink={revokeExistingShareLink}
      />
      <SettingsPanel
        open={isSettingsOpen()}
        onClose={() => setIsSettingsOpen(false)}
      />
      <ConfirmModal
        open={showClearSessionConfirm()}
        onClose={() => setShowClearSessionConfirm(false)}
        title="清空会话？"
        description={CONFIRM_CLEAR_SESSION}
        confirmLabel="确定"
        onConfirm={() => {
          clearCurrentSessionMessages();
          showToast(TOAST_SESSION_CLEARED, 'success', 2000);
          setShowClearSessionConfirm(false);
        }}
      />
    </div>
  );
};

export default ChatScreen;

