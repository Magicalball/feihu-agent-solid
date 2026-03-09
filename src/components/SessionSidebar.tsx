// 会话侧边栏组件
// 包含会话列表、新建会话按钮、用户信息区域

import type { Component } from 'solid-js';
import { createMemo, createSignal, Show, For, createEffect, onCleanup } from 'solid-js';
import { Dynamic, Portal } from 'solid-js/web';
import { FiX, FiPlus, FiLogIn, FiLogOut, FiMessageSquare, FiEdit2, FiTrash2, FiCheck } from 'solid-icons/fi';
import { VsLayoutSidebarLeft } from 'solid-icons/vs';
import {
  ARIA_USER_MENU,
  getToastAlreadyCurrentSession,
  PLACEHOLDER_ANIMATION_CHARS,
  SESSION_NO_ONGOING_TASK,
  SESSION_TASK_ONGOING,
  TOAST_EXPAND_SIDEBAR_TO_RENAME,
  TOAST_GUEST_NO_DELETE_LAST,
  TOAST_GUEST_ONE_SESSION,
  TOAST_SESSION_NAME_EMPTY,
} from '../constants/copy';
import { sessions, currentSessionId, isGuestMode, createAndSwitchSession, switchToSession, updateSessionName, deleteSession, isSessionLoading, clearSessionState } from '../stores/sessionStore';
import { isSessionSending } from '../stores/chatStore';
import { showToast } from '../stores/toastStore';
import { selectedAgent } from '../stores/agentStore';
import { showLogin, userProfile, setUserProfile } from '../stores/appStore';
import { logout } from '../services/authService';
import { goToAdmin } from '../services/adminAccess';
import type { Session } from '../types/session';
import type { UserProfile } from '../types/auth';

interface SessionSidebarProps {
  isCollapsed: boolean;
  isSmallScreen?: boolean;
  onToggleCollapse: () => void;
  onAgentSelectClick?: () => void;
  /** 点击「设置」时打开设置面板；未传则不展示设置入口 */
  onSettings?: () => void;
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
  const isTaskOngoing = () => isSessionSending(props.session.id);
  const [animIndex, setAnimIndex] = createSignal(0);
  createEffect(() => {
    if (!isTaskOngoing()) return;
    const id = setInterval(() => {
      setAnimIndex((i) => (i + 1) % PLACEHOLDER_ANIMATION_CHARS.length);
    }, 150);
    onCleanup(() => clearInterval(id));
  });

  return (
    <div
      class={`
        group
        px-3 py-2.5 rounded-lg
        flex items-center gap-3
        cursor-pointer
        transition-all duration-150 ease
        ${props.isActive 
          ? 'bg-gray-200 hover:bg-gray-300' 
          : 'bg-transparent hover:bg-gray-200'
        }
        active:scale-[0.98]
        focus:outline-none focus:ring-2 focus:ring-[rgb(var(--color-focus))] focus:ring-offset-2
        ${props.isCollapsed ? 'justify-center px-2' : ''}
        ${props.disabled ? 'opacity-50 cursor-not-allowed' : ''}
      `}
      /**
       * 注意，不允许随意修改这部分代码和注释，
       * 需始终保持onClick始终绑定一个函数，
       * 确保事件委托属性在元素创建时就存在
       * 因为事件处理器初始值为undefined时，
       * 元素上不会设置用于委托的内部属性,
       * 由于Solid对三元表达式的undefined处理，
       * 最终导致事件处理器不会被重新绑定。
       *  **/
      onClick={() => { if (!props.disabled) props.onClick(); }}
    >
      <Show when={!props.isCollapsed}>
        <div class="flex items-center gap-3 flex-1 min-w-0 whitespace-nowrap">
          <div class="w-8 h-8 rounded-lg bg-white/50 backdrop-blur-sm 
                      flex items-center justify-center shrink-0 
                      border border-white/20">
            <FiMessageSquare class="w-4 h-4 text-[rgb(var(--color-text-secondary))]" />
          </div>
          <div class="flex-1 min-w-0">
            <div class="text-sm font-medium text-[rgb(var(--color-text-primary))] truncate">
              {props.session.name}
            </div>
            <div class="text-xs text-[rgb(var(--color-text-tertiary))] truncate flex items-center gap-1">
              <span>{formatTime(props.session.createdAt)}</span>
              <span aria-hidden="true">-</span>
              <Show when={isTaskOngoing()} fallback={<span>{SESSION_NO_ONGOING_TASK}</span>}>
                <span>{SESSION_TASK_ONGOING}</span>
                <span class="inline-block w-4 text-center shrink-0" aria-hidden="true">{PLACEHOLDER_ANIMATION_CHARS[animIndex()]}</span>
              </Show>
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
                 whitespace-nowrap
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

// 与对话中用户头像一致的默认头像（未上传时使用）
const DefaultUserAvatar: Component<{ class?: string }> = (p) => (
  <div
    class={`rounded-full flex items-center justify-center shrink-0 overflow-hidden bg-[rgb(var(--color-primary))] ${p.class ?? 'w-10 h-10'}`}
  >
    <svg class="w-5 h-5 text-white" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
      <path fill-rule="evenodd" d="M10 9a3 3 0 100-6 3 3 0 000 6zm-7 9a7 7 0 1114 0H3z" clip-rule="evenodd" />
    </svg>
  </div>
);

// 登录模式用户信息组件：展开态为 [头像|昵称+邮箱|登出图标]；收起态为头像按钮；点击头像均弹出同一列表
interface AuthenticatedUserInfoProps {
  isCollapsed: boolean;
  profile: UserProfile;
  onLogout: () => void;
  onSettings?: () => void;
}

const avatarButtonClass = (popoverOpen: boolean) =>
  `w-10 h-10 rounded-full flex items-center justify-center shrink-0 overflow-hidden
   border border-white/20
   hover:opacity-90 active:scale-95
   transition-all duration-150 ease
   focus:outline-none focus:ring-2 focus:ring-[rgb(var(--color-focus))] focus:ring-offset-2
   ${popoverOpen ? 'ring-2 ring-[rgb(var(--color-primary))]/50 ring-offset-2 ring-offset-transparent' : ''}`;

const AuthenticatedUserInfo: Component<AuthenticatedUserInfoProps> = (props) => {
  const [popoverOpen, setPopoverOpen] = createSignal(false);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = createSignal(false);
  const [containerEl, setContainerEl] = createSignal<HTMLElement | null>(null);
  let popoverEl: HTMLDivElement | undefined;
  const displayName = () => props.profile.nickname || props.profile.username;
  const isAdmin = () => Array.isArray(props.profile.roles) && props.profile.roles.includes('ADMIN');

  const requestLogout = () => {
    setPopoverOpen(false);
    setLogoutConfirmOpen(true);
  };

  const confirmLogout = () => {
    setLogoutConfirmOpen(false);
    props.onLogout();
  };

  const popoverPosition = () => {
    const el = containerEl();
    if (!el) return { bottom: 0, left: 0 };
    const rect = el.getBoundingClientRect();
    return { bottom: window.innerHeight - rect.top + 8, left: rect.left };
  };

  // 点击外部关闭：排除触发区域和弹出层本身
  createEffect(() => {
    if (!popoverOpen()) return;
    const el = containerEl();
    const handler = (e: MouseEvent) => {
      const target = e.target as Node;
      if (el && target && !el.contains(target) && !(popoverEl?.contains(target))) {
        setPopoverOpen(false);
      }
    };
    const t = setTimeout(() => document.addEventListener('click', handler, true), 0);
    onCleanup(() => {
      clearTimeout(t);
      document.removeEventListener('click', handler, true);
    });
  });

  const AvatarButton: Component = () => (
    <button
      type="button"
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        setPopoverOpen((o) => !o);
        e.currentTarget.blur();
      }}
      class={avatarButtonClass(popoverOpen())}
      aria-label={ARIA_USER_MENU}
      aria-expanded={popoverOpen()}
    >
      <Show
        when={props.profile.avatarUrl}
        fallback={<DefaultUserAvatar class="w-10 h-10" />}
      >
        <img src={props.profile.avatarUrl!} alt="" class="w-full h-full object-cover" />
      </Show>
    </button>
  );

  return (
    <div ref={setContainerEl} class="w-full flex items-center px-4 py-3 gap-3 relative">
      {/* 展开态：左侧头像 | 中间昵称+邮箱上下排 | 右侧登出图标 */}
      <Show when={!props.isCollapsed}>
        <AvatarButton />
        <div class="flex-1 min-w-0 flex flex-col justify-center">
          <div class="text-sm font-medium text-[rgb(var(--color-text-primary))] truncate leading-tight">
            {displayName()}
          </div>
          <div class="text-xs text-[rgb(var(--color-text-secondary))] truncate leading-tight mt-0.5">
            {props.profile.email}
          </div>
        </div>
        <button
          type="button"
          onClick={(e) => {
            requestLogout();
            e.currentTarget.blur();
          }}
          class="shrink-0 w-9 h-9 rounded-lg flex items-center justify-center
                 text-[rgb(var(--color-text-secondary))] hover:text-[rgb(var(--color-primary))]
                 hover:bg-white/10 active:bg-white/20
                 transition-all duration-150 ease
                 focus:outline-none focus:ring-2 focus:ring-[rgb(var(--color-focus))] focus:ring-offset-2"
          aria-label="登出"
        >
          <FiLogOut class="w-5 h-5" />
        </button>
      </Show>
      {/* 收起态：仅头像，点击逻辑与展开态一致 */}
      <Show when={props.isCollapsed}>
        <div class="flex justify-center w-full">
          <AvatarButton />
        </div>
      </Show>

      {/* 弹出层：Portal 到 body，避免被侧边栏 overflow-hidden 裁剪 */}
      <Show when={popoverOpen()}>
        <Portal>
          <div
            ref={popoverEl}
            class="fixed w-[300px] z-50
                   bg-gray-100 rounded-xl border border-gray-200/80 shadow-lg overflow-hidden
                   animate-fade-in"
            style={{ bottom: `${popoverPosition().bottom}px`, left: `${popoverPosition().left}px` }}
            role="dialog"
            aria-label={ARIA_USER_MENU}
            onClick={(e) => e.stopPropagation()}
          >
          <div class="p-4 border-b border-gray-200/80 flex items-center gap-3">
            <Show
              when={props.profile.avatarUrl}
              fallback={<DefaultUserAvatar class="w-12 h-12" />}
            >
              <img src={props.profile.avatarUrl!} alt="" class="w-12 h-12 rounded-full object-cover shrink-0" />
            </Show>
            <div class="flex-1 min-w-0">
              <div class="text-sm font-medium text-[rgb(var(--color-text-primary))] truncate">
                {displayName()}
              </div>
              <div class="text-xs text-[rgb(var(--color-text-secondary))] truncate">
                {props.profile.email}
              </div>
            </div>
          </div>
          <div class="py-1 px-2">
            <Show when={isAdmin()}>
              <button
                type="button"
                onClick={() => {
                  void goToAdmin();
                  setPopoverOpen(false);
                }}
                class="w-full px-4 py-2.5 text-left text-sm text-[rgb(var(--color-text-primary))]
                       rounded-lg cursor-pointer
                       hover:bg-gray-300
                       active:bg-gray-200/60
                       transition-colors duration-150 ease
                       focus:outline-none focus:ring-2 focus:ring-[rgb(var(--color-focus))] focus:ring-inset"
              >
                管理后台
              </button>
            </Show>
            <Show when={typeof props.onSettings === 'function'}>
              <button
                type="button"
                onClick={() => {
                  props.onSettings?.();
                  setPopoverOpen(false);
                }}
                class="w-full px-4 py-2.5 text-left text-sm text-[rgb(var(--color-text-primary))]
                       rounded-lg cursor-pointer
                       hover:bg-gray-300
                       active:bg-gray-200/60
                       transition-colors duration-150 ease
                       focus:outline-none focus:ring-2 focus:ring-[rgb(var(--color-focus))] focus:ring-inset"
              >
                设置
              </button>
            </Show>
            <button
              type="button"
              onClick={() => {
                window.open('https://njfeihu.weixintong365.com:8080/blog/using-doc/', '_blank', 'noopener,noreferrer');
                setPopoverOpen(false);
              }}
              class="w-full px-4 py-2.5 text-left text-sm text-[rgb(var(--color-text-primary))]
                     rounded-lg cursor-pointer
                     hover:bg-gray-300
                     active:bg-gray-200/60
                     transition-colors duration-150 ease
                     focus:outline-none focus:ring-2 focus:ring-[rgb(var(--color-focus))] focus:ring-inset"
            >
              文档&帮助
            </button>
            <button
              type="button"
              onClick={requestLogout}
              class="w-full px-4 py-2.5 text-left text-sm text-[rgb(var(--color-text-primary))]
                     rounded-lg cursor-pointer
                     hover:bg-gray-300
                     active:bg-gray-200/60
                     transition-colors duration-150 ease
                     focus:outline-none focus:ring-2 focus:ring-[rgb(var(--color-focus))] focus:ring-inset"
            >
              登出
            </button>
          </div>
        </div>
        </Portal>
      </Show>

      {/* 登出二次确认：Portal 到 body，避免侧边栏 backdrop-filter 导致 fixed 被限制在 80px 内 */}
      <Show when={logoutConfirmOpen()}>
        <Portal>
          <div
            class="fixed inset-0 z-50 bg-black/20 backdrop-blur-sm animate-fade-in"
            onClick={() => setLogoutConfirmOpen(false)}
          />
          <div class="fixed inset-0 z-50 flex items-center justify-center p-4 pointer-events-none">
            <div
              class="bg-[rgb(var(--color-bg-tertiary))] rounded-2xl p-6 max-w-sm w-full pointer-events-auto animate-fade-in shadow-xl"
              onClick={(e) => e.stopPropagation()}
            >
              <h3 class="text-lg font-semibold text-[rgb(var(--color-text-primary))] mb-2">
                确定要退出登录？
              </h3>
              <p class="text-sm text-[rgb(var(--color-text-secondary))] mb-5">
                退出后需重新登录方可使用已登录功能。
              </p>
              <div class="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setLogoutConfirmOpen(false)}
                  class="px-4 py-2 rounded-xl bg-white/60 hover:bg-white/80 border border-white/30
                         text-sm text-[rgb(var(--color-text-primary))]
                         transition-all duration-150 ease
                         focus:outline-none focus:ring-2 focus:ring-[rgb(var(--color-focus))] focus:ring-offset-2"
                >
                  取消
                </button>
                <button
                  type="button"
                  onClick={confirmLogout}
                  class="px-4 py-2 rounded-xl bg-[rgb(var(--color-primary))] hover:bg-[rgb(var(--color-primary-hover))]
                         text-sm text-white font-semibold
                         transition-all duration-150 ease
                         focus:outline-none focus:ring-2 focus:ring-[rgb(var(--color-focus))] focus:ring-offset-2"
                >
                  确定
                </button>
              </div>
            </div>
          </div>
        </Portal>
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

  // 连续点击「当前会话」次数，切换会话时重置
  const [alreadyCurrentClickCount, setAlreadyCurrentClickCount] = createSignal(0);

  // 当前选中的Agent（响应式）
  const currentAgent = createMemo(() => selectedAgent());

  const beginRename = (session: Session) => {
    if (props.isCollapsed) {
      showToast(TOAST_EXPAND_SIDEBAR_TO_RENAME, 'info', 2000);
      return;
    }
    setRenamingSessionId(session.id);
    setRenameDraft(session.name);
    queueMicrotask(() => renameInputRef()?.focus());
  };

  const commitRename = async (sessionId: string) => {
    const next = renameDraft().trim();
    if (next.length === 0) {
      showToast(TOAST_SESSION_NAME_EMPTY, 'warning', 2000);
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
      showToast(TOAST_GUEST_ONE_SESSION, 'info', 3000);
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
    if (isSessionLoading()) return;
    if (sessionId === currentId()) {
      const nextCount = alreadyCurrentClickCount() + 1;
      setAlreadyCurrentClickCount(nextCount);
      showToast(getToastAlreadyCurrentSession(nextCount), 'info', 1500);
      return;
    }
    setAlreadyCurrentClickCount(0);
    try {
      await switchToSession(sessionId);
    } catch (error) {
      console.error('切换会话失败:', error);
    }
  };

  const requestDeleteSession = (session: Session) => {
    if (disableDeleteInGuest()) {
      showToast(TOAST_GUEST_NO_DELETE_LAST, 'info', 2500);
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
    showLogin();
  };

  const handleLogout = async () => {
    await logout();
    clearSessionState();
    setUserProfile(null);
    showLogin();
  };

  // Agent选择相关事件处理
  const handleAgentSelectClick = () => {
    props.onAgentSelectClick?.();
  };

  return (
    <aside 
      class={`
        h-screen-safe
        flex flex-col
        shrink-0
        glass-sm
        border-r border-white/20
        transition-all duration-300 ease-in-out
        overflow-hidden
        ${props.isCollapsed ? 'w-20' : 'w-[300px]'}
        ${props.isSmallScreen && !props.isCollapsed 
          ? 'fixed left-0 top-0 z-50' 
          : 'relative z-10'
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
          <div class="flex items-center gap-2 min-w-0 cursor-default whitespace-nowrap">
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
                 hover:bg-gray-200 
                 active:bg-gray-300 
                 active:scale-95
                 transition-all duration-150 ease
                 focus:outline-none focus:ring-2 focus:ring-[rgb(var(--color-focus))] focus:ring-offset-2"
          aria-label={props.isCollapsed ? '展开侧边栏' : '收起侧边栏'}
        >
          <VsLayoutSidebarLeft class="w-5 h-5" />
        </button>
      </div>
      
      {/* 侧边栏Agent展示区域：上下等距 */}
      <div class="mx-4 my-3 shrink-0">
        <button 
          onClick={handleAgentSelectClick}
          class={`
            w-full px-4 py-3 rounded-xl
            flex items-center gap-3
            whitespace-nowrap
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
          aria-label="选择功能"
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
                  <span class="flex-1 text-left truncate whitespace-nowrap text-[rgb(var(--color-text-secondary))]">
                    未选择功能
                  </span>
                </>
              }
            >
              <div class="w-5 h-5 rounded-lg bg-white/50 backdrop-blur-sm 
                          flex items-center justify-center shrink-0 
                          border border-white/20">
                <Dynamic component={currentAgent()!.icon} class="w-3 h-3 text-[rgb(var(--color-text-secondary))]" />
              </div>
              <span class="flex-1 text-left truncate whitespace-nowrap">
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
      
      {/* 新建会话按钮：上下等距，视觉居中 */}
      <div class="mx-4 my-3 shrink-0">
        <button 
          onClick={handleCreateSession}
          disabled={!canCreateSession() || isSessionLoading()}
          class={`
            w-full px-4 py-3 rounded-xl
            flex items-center gap-2
            whitespace-nowrap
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
      <div class="flex-1 overflow-y-auto overflow-x-hidden px-3 py-2 space-y-1 min-h-0">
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
      
      {/* 底部用户信息区域：顶部分割边框区分与上方内容 */}
      <div class="shrink-0 border-t border-[rgba(0,0,0,0.08)]">
        <Show 
          when={userProfile()}
          fallback={
            <GuestUserInfo 
              isCollapsed={props.isCollapsed}
              onLogin={handleLogin}
            />
          }
        >
          {(profile) => (
            <AuthenticatedUserInfo 
              isCollapsed={props.isCollapsed}
              profile={profile()}
              onLogout={handleLogout}
              onSettings={props.onSettings}
            />
          )}
        </Show>
      </div>

      {/* 删除确认弹窗：Portal 到 body，避免被侧边栏层级限制 */}
      <Show when={deleteConfirmSessionId() !== null}>
        <Portal>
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
        </Portal>
      </Show>
    </aside>
  );
};

export default SessionSidebar;

