// 会话侧边栏组件
// 包含会话列表、新建会话按钮、用户信息区域

import type { Component } from 'solid-js';
import { createMemo, createSignal, Show, For } from 'solid-js';
import { Dynamic } from 'solid-js/web';
import { FiX, FiPlus, FiLogIn, FiMessageSquare, FiEdit2, FiTrash2, FiCheck } from 'solid-icons/fi';
import { VsLayoutSidebarLeft } from 'solid-icons/vs';
import { sessions, currentSessionId, isGuestMode, createAndSwitchSession, switchToSession, updateSessionName, deleteSession, isAuthenticated, isSessionLoading } from '../stores/sessionStore';
import { showToast } from '../stores/toastStore';
import { selectedAgent } from '../stores/agentStore';
import type { Session } from '../types/session';

interface SessionSidebarProps {
  isCollapsed: boolean;
  isSmallScreen?: boolean;
  onToggleCollapse: () => void;
  onAgentSelectClick?: () => void;
}

//格式化时间显示
const formatTime = (timestamp: number): string => {
  const now = Date.now();
  const diff = now - timestamp;
  const minutes = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);
  
  if (minutes < 1) return '刚刚';
  if (minutes < 60) return `${minutes}分钟前`;
  if (hours < 24) return `${hours}小时前`;
  if (days < 7) return `${days}天前`;
  
  const date = new Date(timestamp);
  return `${date.getMonth() + 1}/${date.getDate()}`;
};

//会话项组件（内联）
interface SessionItemProps {
  session: Session;
  isActive: boolean;
  isCollapsed: boolean;
  onClick: () => void;
  onRename: () => void;
  onDelete: () => void;
  disableDelete?: boolean;
  disabled?: boolean; // 是否禁用（加载中）
}

const SessionItem: Component<SessionItemProps> = (props) => {
  return (
    <div
      class={`
        group
        px-3 py-2.5 rounded-lg
        flex items-center gap-3
        cursor-pointer
        transition-all duration-150 ease
        ${props.isActive 
          ? 'bg-white/40 backdrop-blur-sm ring-1 ring-[rgb(var(--color-primary))]/20' 
          : 'bg-transparent hover:bg-white/10'
        }
        active:scale-[0.98]
        focus:outline-none focus:ring-2 focus:ring-[rgb(var(--color-focus))] focus:ring-offset-2
        ${props.isCollapsed ? 'justify-center px-2' : ''}
        ${props.disabled ? 'opacity-50 cursor-not-allowed' : ''}
      `}
      onClick={props.disabled ? undefined : props.onClick}
    >
      <Show when={!props.isCollapsed}>
        <div class="flex items-center gap-3 flex-1 min-w-0">
          <div class="w-8 h-8 rounded-lg bg-white/50 backdrop-blur-sm 
                      flex items-center justify-center shrink-0 
                      border border-white/20">
            <FiMessageSquare class="w-4 h-4 text-[rgb(var(--color-text-secondary))]" />
          </div>
          <div class="flex-1 min-w-0">
            <div class="text-sm font-medium text-[rgb(var(--color-text-primary))] truncate">
              {props.session.name}
            </div>
            <div class="text-xs text-[rgb(var(--color-text-tertiary))] truncate">
              {formatTime(props.session.updatedAt)} · {props.session.messageCount}条消息
            </div>
          </div>

          {/* 操作按钮：仅展开态显示；hover 出现 */}
          <div class="flex items-center gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity duration-150">
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                props.onRename();
              }}
              class="w-8 h-8 rounded-lg flex items-center justify-center
                     text-[rgb(var(--color-text-secondary))]
                     hover:bg-white/20 active:bg-white/30
                     transition-all duration-150 ease
                     focus:outline-none focus:ring-2 focus:ring-[rgb(var(--color-focus))] focus:ring-offset-2"
              aria-label="重命名会话"
            >
              <FiEdit2 class="w-4 h-4" />
            </button>
            <button
              type="button"
              disabled={props.disableDelete}
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                if (!props.disableDelete) props.onDelete();
              }}
              class="w-8 h-8 rounded-lg flex items-center justify-center
                     text-[rgb(var(--color-text-secondary))]
                     hover:bg-white/20 active:bg-white/30
                     transition-all duration-150 ease
                     focus:outline-none focus:ring-2 focus:ring-[rgb(var(--color-focus))] focus:ring-offset-2
                     disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-transparent"
              aria-label="删除会话"
            >
              <FiTrash2 class="w-4 h-4" />
            </button>
          </div>
        </div>
      </Show>
      <Show when={props.isCollapsed}>
        <div class="w-10 h-10 rounded-lg bg-white/50 backdrop-blur-sm 
                    flex items-center justify-center 
                    border border-white/20">
          <FiMessageSquare class="w-5 h-5 text-[rgb(var(--color-text-secondary))]" />
        </div>
      </Show>
    </div>
  );
};

//游客模式用户信息组件（内联）
interface GuestUserInfoProps {
  isCollapsed: boolean;
  onLogin: () => void;
}

const GuestUserInfo: Component<GuestUserInfoProps> = (props) => {
  return (
    <div class="flex items-center justify-center px-4 py-3">
      <Show when={!props.isCollapsed}>
        {/* 展开状态：仅显示登录/注册按钮 */}
        <button 
          onClick={(e) => {
            props.onLogin();
            e.currentTarget.blur();
          }}
          class="w-full h-12 
                 bg-[rgb(var(--color-primary))] text-white 
                 rounded-xl 
                 font-semibold
                 flex items-center justify-center gap-2
                 hover:bg-[rgb(var(--color-primary-hover))] 
                 hover:shadow-md
                 active:bg-[rgb(var(--color-primary))] 
                 active:scale-[0.98]
                 transition-all duration-200 ease
                 focus:outline-none focus:ring-2 focus:ring-[rgb(var(--color-focus))] focus:ring-offset-2
                 shadow-sm"
        >
          <FiLogIn class="w-5 h-5" />
          <span>登录/注册</span>
        </button>
      </Show>
      <Show when={props.isCollapsed}>
        {/* 收起状态：仅显示登录图标按钮 */}
        <button 
          onClick={(e) => {
            props.onLogin();
            e.currentTarget.blur();
          }}
          class="w-12 h-12 
                 bg-[rgb(var(--color-primary))] text-white 
                 rounded-full
                 flex items-center justify-center
                 hover:bg-[rgb(var(--color-primary-hover))] 
                 hover:shadow-md
                 active:bg-[rgb(var(--color-primary))] 
                 active:scale-[0.95]
                 transition-all duration-200 ease
                 focus:outline-none focus:ring-2 focus:ring-[rgb(var(--color-focus))] focus:ring-offset-2
                 shadow-sm"
          aria-label="登录/注册"
        >
          <FiLogIn class="w-6 h-6" />
        </button>
      </Show>
    </div>
  );
};

//登录模式用户信息组件（内联，暂不实现，预留接口）
interface AuthenticatedUserInfoProps {
  isCollapsed: boolean;
}

const AuthenticatedUserInfo: Component<AuthenticatedUserInfoProps> = (props) => {
  // 暂不实现，预留接口
  return (
    <div class="px-4 py-3">
      <Show when={!props.isCollapsed}>
        <div class="text-sm text-[rgb(var(--color-text-secondary))]">
          登录模式（待实现）
        </div>
      </Show>
      <Show when={props.isCollapsed}>
        <div class="w-10 h-10 rounded-full bg-white/50 backdrop-blur-sm 
                    flex items-center justify-center 
                    border border-white/20">
          <div class="w-6 h-6 rounded-full bg-[rgb(var(--color-text-secondary))]"></div>
        </div>
      </Show>
    </div>
  );
};

//会话侧边栏主组件
const SessionSidebar: Component<SessionSidebarProps> = (props) => {
  // 计算属性
  const guestMode = createMemo(() => isGuestMode());
  const disableDeleteInGuest = createMemo(() => guestMode() && sessions.length <= 1);
  const canCreateSession = createMemo(() => {
    if (guestMode()) {
      // 游客模式：限制为1个会话
      return sessions.length < 1;
    }
    return true; // 登录模式：无限制
  });
  
  // 获取当前会话 ID（响应式）
  const currentId = createMemo(() => currentSessionId());

  // 重命名状态
  const [renamingSessionId, setRenamingSessionId] = createSignal<string | null>(null);
  const [renameDraft, setRenameDraft] = createSignal('');
  const [renameInputRef, setRenameInputRef] = createSignal<HTMLInputElement>();

  // 删除确认弹窗
  const [deleteConfirmSessionId, setDeleteConfirmSessionId] = createSignal<string | null>(null);

  // 当前选中的Agent（响应式）
  const currentAgent = createMemo(() => selectedAgent());

  const beginRename = (session: Session) => {
    if (props.isCollapsed) {
      showToast('请先展开侧边栏再重命名会话', 'info', 2000);
      return;
    }
    setRenamingSessionId(session.id);
    setRenameDraft(session.name);
    queueMicrotask(() => renameInputRef()?.focus());
  };

  const commitRename = async (sessionId: string) => {
    const next = renameDraft().trim();
    if (next.length === 0) {
      showToast('会话名称不能为空', 'warning', 2000);
      return;
    }
    await updateSessionName(sessionId, next);
    setRenamingSessionId(null);
    setRenameDraft('');
  };

  const cancelRename = () => {
    setRenamingSessionId(null);
    setRenameDraft('');
  };

  // 事件处理
  const handleCreateSession = async () => {
    if (!canCreateSession()) {
      showToast('游客模式下只能创建一个会话，请登录以创建更多会话', 'info', 3000);
      return;
    }
    
    // 如果正在加载，避免重复创建
    if (isSessionLoading()) {
      return;
    }
    
    try {
      await createAndSwitchSession();
    } catch (error) {
      // 错误已在 createAndSwitchSession 中处理并显示 Toast
      console.error('创建会话失败:', error);
    }
  };

  const handleSessionClick = async (sessionId: string) => {
    // 如果正在加载或点击的是当前会话，直接返回
    if (isSessionLoading() || sessionId === currentId()) {
      return;
    }
    
    try {
      await switchToSession(sessionId);
    } catch (error) {
      // 错误已在 switchToSession 中处理并显示 Toast
      console.error('切换会话失败:', error);
    }
  };

  const requestDeleteSession = (session: Session) => {
    if (disableDeleteInGuest()) {
      showToast('游客模式下不允许删除唯一会话', 'info', 2500);
      return;
    }
    setDeleteConfirmSessionId(session.id);
  };

  const confirmDeleteSession = async () => {
    const sid = deleteConfirmSessionId();
    if (!sid) return;
    try {
      await deleteSession(sid);
    } finally {
      setDeleteConfirmSessionId(null);
    }
  };

  const handleLogin = () => {
    // 打开登录/注册弹窗或跳转（暂不实现）
    showToast('登录功能待实现', 'info', 2000);
  };

  // Agent选择相关事件处理
  const handleAgentSelectClick = () => {
    props.onAgentSelectClick?.();
  };

  return (
    <aside 
      class={`
        h-screen
        flex flex-col
        shrink-0
        glass-sm
        border-r border-white/20
        transition-all duration-300 ease-in-out
        ${props.isCollapsed ? 'w-20' : 'w-[300px]'}
        ${props.isSmallScreen && !props.isCollapsed 
          ? 'fixed left-0 top-0 z-50' 
          : 'relative'
        }
      `}
    >
      {/* 顶部栏 */}
      <div class={`
        flex items-center shrink-0 border-b border-white/10
        ${props.isCollapsed ? 'justify-center px-3 py-3' : 'justify-between px-4 py-3'}
      `}>
        {/* Logo（纯展示；收起时不显示） */}
        <Show when={!props.isCollapsed}>
          <div class="flex items-center gap-2 min-w-0 cursor-default">
            <img src="/logo.png" alt="Logo" class="w-8 h-8 shrink-0" />
            <span class="text-lg font-semibold text-[rgb(var(--color-text-primary))] truncate">
              FaeHive
            </span>
          </div>
        </Show>
        {/* 汉堡按钮 */}
        <button
          onClick={(e) => {
            props.onToggleCollapse();
            e.currentTarget.blur();
          }}
          class="w-8 h-8 rounded-lg flex items-center justify-center
                 text-[rgb(var(--color-text-secondary))] 
                 hover:bg-white/10 
                 active:bg-white/20 
                 active:scale-95
                 transition-all duration-150 ease
                 focus:outline-none focus:ring-2 focus:ring-[rgb(var(--color-focus))] focus:ring-offset-2"
          aria-label={props.isCollapsed ? '展开侧边栏' : '收起侧边栏'}
        >
          <VsLayoutSidebarLeft class="w-5 h-5" />
        </button>
      </div>
      
      {/* 侧边栏Agent展示区域 */}
      <div class="mx-4 mt-3 shrink-0">
        <button 
          onClick={handleAgentSelectClick}
          class={`
            w-full px-4 py-3 rounded-xl
            flex items-center gap-3
            bg-white/60 backdrop-blur-sm
            border border-transparent
            text-[rgb(var(--color-text-primary))] 
            font-medium
            hover:bg-white/80
            hover:border-gray-300
            active:bg-white/70
            active:scale-[0.98]
            transition-all duration-150 ease
            focus:outline-none focus:ring-2 focus:ring-[rgb(var(--color-focus))] focus:ring-offset-2
            ${props.isCollapsed ? 'justify-center px-3' : 'justify-start'}
          `}
          aria-label="选择 Agent"
        >
          <Show when={!props.isCollapsed}>
            <Show 
              when={currentAgent()}
              fallback={
                <>
                  <div class="w-5 h-5 rounded-lg bg-white/50 backdrop-blur-sm 
                              flex items-center justify-center shrink-0 
                              border border-white/20">
                    <FiMessageSquare class="w-3 h-3 text-[rgb(var(--color-text-secondary))]" />
                  </div>
                  <span class="flex-1 text-left truncate text-[rgb(var(--color-text-secondary))]">
                    未选择Agent
                  </span>
                </>
              }
            >
              <div class="w-5 h-5 rounded-lg bg-white/50 backdrop-blur-sm 
                          flex items-center justify-center shrink-0 
                          border border-white/20">
                <Dynamic component={currentAgent()!.icon} class="w-3 h-3 text-[rgb(var(--color-text-secondary))]" />
              </div>
              <span class="flex-1 text-left truncate">
                {currentAgent()!.title}
              </span>
            </Show>
          </Show>
          <Show when={props.isCollapsed}>
            <Show 
              when={currentAgent()}
              fallback={
                <div class="w-5 h-5 rounded-lg bg-white/50 backdrop-blur-sm 
                            flex items-center justify-center 
                            border border-white/20">
                  <FiMessageSquare class="w-3 h-3 text-[rgb(var(--color-text-secondary))]" />
                </div>
              }
            >
              <div class="w-5 h-5 rounded-lg bg-white/50 backdrop-blur-sm 
                          flex items-center justify-center 
                          border border-white/20">
                <Dynamic component={currentAgent()!.icon} class="w-3 h-3 text-[rgb(var(--color-text-secondary))]" />
              </div>
            </Show>
          </Show>
        </button>
      </div>
      
      {/* 新建会话按钮 */}
      <div class="mx-4 mb-3 shrink-0">
        <button 
          onClick={handleCreateSession}
          disabled={!canCreateSession() || isSessionLoading()}
          class={`
            w-full px-4 py-3 rounded-xl
            flex items-center gap-2
            bg-white/60 backdrop-blur-sm
            border border-transparent
            text-[rgb(var(--color-text-primary))] 
            font-medium
            hover:bg-white/80 
            hover:border-gray-300
            active:bg-white/70 
            active:scale-[0.98]
            disabled:opacity-50 
            disabled:cursor-not-allowed
            disabled:hover:bg-white/60
            disabled:hover:border-transparent
            disabled:active:scale-100
            transition-all duration-150 ease
            focus:outline-none focus:ring-2 focus:ring-[rgb(var(--color-focus))] focus:ring-offset-2
            ${props.isCollapsed ? 'justify-center px-3' : 'justify-start'}
          `}
          aria-label="新建会话"
        >
          <Show when={!props.isCollapsed} fallback={<FiPlus class="w-5 h-5" />}>
            <FiPlus class="w-5 h-5" />
            <span>新建会话</span>
          </Show>
        </button>
      </div>
      
      {/* 会话列表 */}
      <div class="flex-1 overflow-y-auto px-3 py-2 space-y-1 min-h-0">
        <For each={sessions}>
          {(session) => (
            <Show
              when={renamingSessionId() === session.id && !props.isCollapsed}
              fallback={
                <SessionItem
                  session={session}
                  isActive={session.id === currentId()}
                  isCollapsed={props.isCollapsed}
                  disableDelete={disableDeleteInGuest()}
                  disabled={isSessionLoading()}
                  onClick={() => handleSessionClick(session.id)}
                  onRename={() => beginRename(session)}
                  onDelete={() => requestDeleteSession(session)}
                />
              }
            >
              {/* 重命名态：内联输入 */}
              <div
                class={`
                  px-3 py-2.5 rounded-lg
                  bg-white/40 backdrop-blur-sm ring-1 ring-[rgb(var(--color-primary))]/20
                `}
              >
                <div class="flex items-center gap-2">
                  <div class="w-8 h-8 rounded-lg bg-white/50 backdrop-blur-sm 
                              flex items-center justify-center shrink-0 
                              border border-white/20">
                    <FiMessageSquare class="w-4 h-4 text-[rgb(var(--color-text-secondary))]" />
                  </div>
                  <input
                    ref={setRenameInputRef}
                    value={renameDraft()}
                    onInput={(e) => setRenameDraft(e.currentTarget.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        commitRename(session.id);
                      } else if (e.key === 'Escape') {
                        e.preventDefault();
                        cancelRename();
                      }
                    }}
                    class="flex-1 min-w-0
                           bg-white/60 backdrop-blur-sm
                           border border-white/30
                           rounded-lg
                           px-3 py-2
                           text-sm text-[rgb(var(--color-text-primary))]
                           focus:outline-none focus:ring-2 focus:ring-[rgb(var(--color-focus))] focus:ring-offset-2"
                    aria-label="输入会话名称"
                  />
                  <button
                    type="button"
                    onClick={() => commitRename(session.id)}
                    class="w-9 h-9 rounded-lg flex items-center justify-center
                           bg-white/60 hover:bg-white/80 border border-white/30
                           text-[rgb(var(--color-text-primary))]
                           transition-all duration-150 ease
                           active:scale-[0.98]
                           focus:outline-none focus:ring-2 focus:ring-[rgb(var(--color-focus))] focus:ring-offset-2"
                    aria-label="确认重命名"
                  >
                    <FiCheck class="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={cancelRename}
                    class="w-9 h-9 rounded-lg flex items-center justify-center
                           bg-white/60 hover:bg-white/80 border border-white/30
                           text-[rgb(var(--color-text-primary))]
                           transition-all duration-150 ease
                           active:scale-[0.98]
                           focus:outline-none focus:ring-2 focus:ring-[rgb(var(--color-focus))] focus:ring-offset-2"
                    aria-label="取消重命名"
                  >
                    <FiX class="w-4 h-4" />
                  </button>
                </div>
              </div>
            </Show>
          )}
        </For>
      </div>
      
      {/* 底部用户信息区域 */}
      <div class="shrink-0 border-t border-white/10">
        <Show 
          when={isAuthenticated()}
          fallback={
            <GuestUserInfo 
              isCollapsed={props.isCollapsed}
              onLogin={handleLogin}
            />
          }
        >
          <AuthenticatedUserInfo 
            isCollapsed={props.isCollapsed}
          />
        </Show>
      </div>

      {/* 删除确认弹窗 */}
      <Show when={deleteConfirmSessionId() !== null}>
        <div
          class="fixed inset-0 z-50 bg-black/20 backdrop-blur-sm animate-fade-in"
          onClick={() => setDeleteConfirmSessionId(null)}
        />
        <div class="fixed inset-0 z-50 flex items-center justify-center p-4 pointer-events-none">
          <div
            class="glass-sm rounded-2xl p-6 max-w-sm w-full pointer-events-auto animate-fade-in"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 class="text-lg font-semibold text-[rgb(var(--color-text-primary))] mb-2">
              删除会话？
            </h3>
            <p class="text-sm text-[rgb(var(--color-text-secondary))] mb-5">
              删除后该会话的本地历史消息将被移除，此操作不可撤销。
            </p>
            <div class="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteConfirmSessionId(null)}
                class="px-4 py-2 rounded-xl bg-white/60 hover:bg-white/80 border border-white/30
                      text-sm text-[rgb(var(--color-text-primary))]
                      transition-all duration-150 ease
                      active:scale-[0.98]
                      focus:outline-none focus:ring-2 focus:ring-[rgb(var(--color-focus))] focus:ring-offset-2"
              >
                取消
              </button>
              <button
                type="button"
                onClick={confirmDeleteSession}
                class="px-4 py-2 rounded-xl bg-[rgb(var(--color-primary))] hover:bg-[rgb(var(--color-primary-hover))]
                      text-sm text-white font-semibold
                      transition-all duration-150 ease
                      active:scale-[0.98]
                      focus:outline-none focus:ring-2 focus:ring-[rgb(var(--color-focus))] focus:ring-offset-2"
              >
                删除
              </button>
            </div>
          </div>
        </div>
      </Show>
    </aside>
  );
};

export default SessionSidebar;

