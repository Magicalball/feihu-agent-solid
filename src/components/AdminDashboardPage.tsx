import type { Component } from 'solid-js';
import { createMemo, createSignal, For, onCleanup, onMount, Show } from 'solid-js';
import { FiHome, FiFileText, FiSettings, FiMenu } from 'solid-icons/fi';
import { Dynamic } from 'solid-js/web';
import { showChat, userProfile } from '../stores/appStore';
import { replacePath } from '../services/navigation';
import AdminDocumentsSection from './admin/AdminDocumentsSection';

const MEDIA_MD = '(min-width: 768px)';
type AdminSection = 'overview' | 'documents' | 'settings';

const AdminDashboardPage: Component = () => {
  const [section, setSection] = createSignal<AdminSection>('overview');
  const [isSmallScreen, setIsSmallScreen] = createSignal(
    typeof window !== 'undefined' && !window.matchMedia(MEDIA_MD).matches
  );
  const [isNavOpen, setIsNavOpen] = createSignal(false);

  onMount(() => {
    const mql = window.matchMedia(MEDIA_MD);
    const handle = () => {
      const small = !mql.matches;
      setIsSmallScreen(small);
      if (small) setIsNavOpen(false);
    };
    mql.addEventListener('change', handle);
    onCleanup(() => mql.removeEventListener('change', handle));
  });

  const navItems = createMemo(() => [
    { id: 'overview' as const, label: '概览', icon: FiHome },
    { id: 'documents' as const, label: '文档管理', icon: FiFileText },
    { id: 'settings' as const, label: '系统设置', icon: FiSettings },
  ]);

  const title = createMemo(() => {
    const map: Record<AdminSection, string> = {
      overview: '概览',
      documents: '文档管理',
      settings: '系统设置',
    };
    return map[section()];
  });

  const handleBackToSite = () => {
    replacePath('/');
    showChat();
  };

  return (
    <div class="h-screen-safe bg-[rgb(var(--color-bg-secondary))] flex flex-col overflow-hidden">
      <header class="shrink-0 bg-[rgb(var(--color-bg-secondary))] border-b border-[rgb(var(--color-border))]">
        <div class="w-full px-4 md:px-6 py-3 flex items-center justify-between gap-3">
          <div class="flex items-center gap-2 min-w-0 select-none">
            <Show when={isSmallScreen()}>
              <button
                type="button"
                onClick={(e) => {
                  setIsNavOpen((o) => !o);
                  e.currentTarget.blur();
                }}
                class="w-9 h-9 rounded-lg flex items-center justify-center shrink-0
                       text-[rgb(var(--color-text-secondary))] hover:bg-gray-200 active:bg-gray-300
                       transition-all duration-150 ease
                       focus:outline-none focus:ring-2 focus:ring-[rgb(var(--color-focus))] focus:ring-inset"
                aria-label={isNavOpen() ? '收起菜单' : '展开菜单'}
              >
                <FiMenu class="w-5 h-5" />
              </button>
            </Show>
            <img src="/logo.png" alt="FaeHive Logo" class="w-8 h-8 shrink-0" />
            <div class="min-w-0">
              <div class="text-sm text-[rgb(var(--color-text-secondary))] leading-tight">管理后台</div>
              <div class="text-lg font-semibold text-[rgb(var(--color-text-primary))] truncate leading-tight">
                FaeHive
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={(e) => {
              handleBackToSite();
              e.currentTarget.blur();
            }}
            class="inline-flex items-center justify-center shrink-0
                   text-sm md:text-base font-medium px-4 py-2 rounded-lg
                   bg-black hover:bg-neutral-800 active:bg-neutral-900 active:scale-[0.98]
                   border border-black
                   text-white
                   transition-all duration-150 ease
                   shadow-sm hover:shadow
                   focus:outline-none focus:ring-2 focus:ring-black/40 focus:ring-offset-2"
          >
            返回站点
          </button>
        </div>
      </header>

      {/* 小尺寸：展开时的遮罩，点击关闭 */}
      <Show when={isSmallScreen() && isNavOpen()}>
        <div
          class="fixed inset-0 z-40 bg-black/20 backdrop-blur-sm animate-fade-in"
          onClick={() => setIsNavOpen(false)}
        />
      </Show>

      {/* 小尺寸：浮层侧栏 */}
      <Show when={isSmallScreen() && isNavOpen()}>
        <aside
          class="fixed left-0 top-0 bottom-0 z-50 w-[260px] border-r border-[rgb(var(--color-border))] bg-[rgb(var(--color-bg-secondary))] shadow-xl animate-fade-in"
          role="dialog"
          aria-label="功能菜单"
        >
          <div class="px-4 py-4">
            <div class="text-xs text-[rgb(var(--color-text-tertiary))] mb-2">功能</div>
            <nav class="space-y-1">
              <For each={navItems()}>
                {(item) => (
                  <button
                    type="button"
                    onClick={(e) => {
                      setSection(item.id);
                      setIsNavOpen(false);
                      e.currentTarget.blur();
                    }}
                    class={`
                      w-full px-3 py-2 rounded-xl
                      flex items-center gap-3
                      text-sm
                      transition-all duration-150 ease
                      focus:outline-none focus:ring-2 focus:ring-[rgb(var(--color-focus))] focus:ring-inset
                      ${section() === item.id
                        ? 'bg-[rgb(var(--color-bg-tertiary))] text-[rgb(var(--color-text-primary))]'
                        : 'bg-transparent text-[rgb(var(--color-text-secondary))] hover:bg-[rgb(var(--color-bg-tertiary))] hover:text-[rgb(var(--color-text-primary))]'}
                    `}
                    aria-current={section() === item.id ? 'page' : undefined}
                  >
                    <div class="w-8 h-8 rounded-lg bg-white/60 backdrop-blur-sm border border-white/30 flex items-center justify-center shrink-0">
                      <Dynamic component={item.icon} class="w-4 h-4" />
                    </div>
                    <span class="truncate">{item.label}</span>
                  </button>
                )}
              </For>
            </nav>
          </div>
        </aside>
      </Show>

      <div class="flex-1 min-h-0 flex overflow-hidden">
        {/* 宽尺寸：常驻侧栏 */}
        <Show when={!isSmallScreen()}>
          <aside class="shrink-0 w-[260px] border-r border-[rgb(var(--color-border))] bg-[rgb(var(--color-bg-secondary))]">
            <div class="px-4 py-4">
              <div class="text-xs text-[rgb(var(--color-text-tertiary))] mb-2">功能</div>
              <nav class="space-y-1">
                <For each={navItems()}>
                  {(item) => (
                    <button
                      type="button"
                      onClick={(e) => {
                        setSection(item.id);
                        e.currentTarget.blur();
                      }}
                      class={`
                        w-full px-3 py-2 rounded-xl
                        flex items-center gap-3
                        text-sm
                        transition-all duration-150 ease
                        focus:outline-none focus:ring-2 focus:ring-[rgb(var(--color-focus))] focus:ring-inset
                        ${section() === item.id
                          ? 'bg-[rgb(var(--color-bg-tertiary))] text-[rgb(var(--color-text-primary))]'
                          : 'bg-transparent text-[rgb(var(--color-text-secondary))] hover:bg-[rgb(var(--color-bg-tertiary))] hover:text-[rgb(var(--color-text-primary))]'}
                      `}
                      aria-current={section() === item.id ? 'page' : undefined}
                    >
                      <div class="w-8 h-8 rounded-lg bg-white/60 backdrop-blur-sm border border-white/30 flex items-center justify-center shrink-0">
                        <Dynamic component={item.icon} class="w-4 h-4" />
                      </div>
                      <span class="truncate">{item.label}</span>
                    </button>
                  )}
                </For>
              </nav>
            </div>
          </aside>
        </Show>

        <main class="flex-1 min-w-0 min-h-0 overflow-y-auto">
          <div class="max-w-[1100px] mx-auto px-4 md:px-8 py-6">
            <div class="flex items-end justify-between gap-3 mb-6">
              <div class="min-w-0">
                <h1 class="text-2xl font-semibold text-[rgb(var(--color-text-primary))] truncate">{title()}</h1>
                <Show when={userProfile()}>
                  {(p) => (
                    <div class="text-sm text-[rgb(var(--color-text-secondary))] mt-1 truncate">
                      {p().email}
                    </div>
                  )}
                </Show>
              </div>
            </div>

            <Show when={section() === 'documents'}>
              <AdminDocumentsSection />
            </Show>
            <Show when={section() === 'overview'}>
              <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div class="glass-sm rounded-2xl p-5">
                  <div class="text-sm text-[rgb(var(--color-text-secondary))]">模块状态</div>
                  <div class="mt-2 text-2xl font-semibold text-[rgb(var(--color-text-primary))]">待接入</div>
                  <div class="mt-2 text-sm text-[rgb(var(--color-text-tertiary))]">UI 框架已就绪</div>
                </div>
                <div class="glass-sm rounded-2xl p-5">
                  <div class="text-sm text-[rgb(var(--color-text-secondary))]">权限</div>
                  <div class="mt-2 text-2xl font-semibold text-[rgb(var(--color-text-primary))]">ADMIN</div>
                  <div class="mt-2 text-sm text-[rgb(var(--color-text-tertiary))]">仅管理员可访问</div>
                </div>
                <div class="glass-sm rounded-2xl p-5">
                  <div class="text-sm text-[rgb(var(--color-text-secondary))]">下一步</div>
                  <div class="mt-2 text-2xl font-semibold text-[rgb(var(--color-text-primary))]">接 API</div>
                  <div class="mt-2 text-sm text-[rgb(var(--color-text-tertiary))]">按模块逐步接入</div>
                </div>
              </div>
            </Show>
            <Show when={section() !== 'overview' && section() !== 'documents'}>
              <div class="glass-sm rounded-2xl p-10 text-center">
                <h2 class="text-lg font-semibold text-[rgb(var(--color-text-primary))] mb-2">建设中</h2>
                <p class="text-sm text-[rgb(var(--color-text-secondary))]">
                  该功能模块尚未接入后端接口与业务逻辑。
                </p>
              </div>
            </Show>
          </div>
        </main>
      </div>
    </div>
  );
};

export default AdminDashboardPage;

