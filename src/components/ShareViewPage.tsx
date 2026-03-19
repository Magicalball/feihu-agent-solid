import type { Component } from 'solid-js';
import { createMemo, createResource, createSignal, For, Show, onMount } from 'solid-js';
import MessageItem from './MessageItem';
import type { Message } from '../types/message';
import { getPublicShareByToken, ShareApiError } from '../services/shareService';
import BackToTopButton from './ui/BackToTopButton';

interface ShareViewPageProps {
  token: string;
}

interface ParsedSnapshot {
  sessionCreatedAt?: number;
  messages: Message[];
}

type ShareViewStatus = 'ok' | 'invalid' | 'error';

interface ShareViewResourceData {
  status: ShareViewStatus;
  title: string;
  snapshotContent: string;
  errorMessage?: string;
}

const COMMUNITY_LINKS = [
  { label: '官网', href: 'https://www.feihu365.com/' },
] as const;

const formatDate = (timestamp?: number): string => {
  if (!timestamp || Number.isNaN(timestamp)) return '';
  const date = new Date(timestamp);
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}年 ${m}月 ${d}日`;
};

const parseSnapshotContent = (raw: string): ParsedSnapshot => {
  const text = raw.trim();
  if (!text) return { messages: [] };
  try {
    const parsed = JSON.parse(text) as {
      sessionCreatedAt?: number;
      messages?: Array<{
        role?: string;
        content?: string;
        reasoningContent?: string;
        timestamp?: number;
        attachedFileNames?: string[];
        editDecisions?: import('../types/message').EditBlockDecision[];
        resolvedContent?: string;
      }>;
    };
    const messages = (parsed.messages || [])
      .filter((item) => item.role === 'assistant' || item.role === 'user')
      .map((item, idx) => ({
        id: `share-${idx}-${item.timestamp ?? Date.now()}`,
        role: item.role as 'assistant' | 'user',
        content: item.content || '',
        reasoningContent: item.reasoningContent || undefined,
        timestamp: item.timestamp || Date.now(),
        attachedFileNames: item.attachedFileNames,
        editDecisions: item.editDecisions,
        resolvedContent: item.resolvedContent,
      }));
    return {
      sessionCreatedAt: parsed.sessionCreatedAt,
      messages,
    };
  } catch {
    // 兼容历史仅 Markdown 的快照，按助手消息渲染。
    return {
      messages: [
        {
          id: 'share-markdown-fallback',
          role: 'assistant',
          content: text,
          timestamp: Date.now(),
        },
      ],
    };
  }
};

const ShareViewPage: Component<ShareViewPageProps> = (props) => {
  const [shareData] = createResource(
    () => props.token,
    async (token): Promise<ShareViewResourceData> => {
      try {
        const data = await getPublicShareByToken(token);
        return {
          status: 'ok',
          title: data.title || '分享会话',
          snapshotContent: data.snapshotContent || '',
        };
      } catch (error) {
        if (
          error instanceof ShareApiError &&
          error.code === 404 &&
          error.message.includes('分享链接已失效')
        ) {
          return {
            status: 'invalid',
            title: '分享会话',
            snapshotContent: '',
          };
        }
        console.error('加载分享内容失败:', error);
        return {
          status: 'error',
          title: '分享会话',
          snapshotContent: '',
          errorMessage: error instanceof Error ? error.message : '加载失败，请稍后重试',
        };
      }
    }
  );

  const parsedSnapshot = createMemo(() => parseSnapshotContent(shareData()?.snapshotContent || ''));
  const sessionDateText = createMemo(() => formatDate(parsedSnapshot().sessionCreatedAt));
  const headerTitle = createMemo(() => shareData()?.title || '分享会话');
  const [showHeader, setShowHeader] = createSignal(true);
  const [showFooter, setShowFooter] = createSignal(true);
  const [showBackToTop, setShowBackToTop] = createSignal(false);
  const [lastScrollY, setLastScrollY] = createSignal(0);
  const [headerHeight, setHeaderHeight] = createSignal(0);
  const [footerHeight, setFooterHeight] = createSignal(0);
  const SCROLL_THRESHOLD = 12;
  let headerRef: HTMLElement | undefined;
  let footerRef: HTMLElement | undefined;

  onMount(() => {
    if (headerRef) {
      setHeaderHeight(headerRef.offsetHeight);
    }
    if (footerRef) {
      setFooterHeight(footerRef.offsetHeight);
    }
  });

  const handleScroll = (event: Event) => {
    const target = event.currentTarget as HTMLElement | null;
    if (!target) return;
    const current = target.scrollTop;
    setShowBackToTop(current > 200);
    const prev = lastScrollY();
    const delta = current - prev;
    if (Math.abs(delta) < SCROLL_THRESHOLD) return;
    if (delta > 0) {
      setShowHeader(false);
      setShowFooter(false);
    } else {
      setShowHeader(true);
      setShowFooter(true);
    }
    setLastScrollY(current);
  };

  return (
    <div class="relative h-screen-safe bg-[rgb(var(--color-bg-secondary))] flex flex-col overflow-hidden">
      <header
        ref={(el) => {
          headerRef = el as HTMLElement | undefined;
        }}
        class={`fixed inset-x-0 top-0 z-20
                 bg-gradient-to-b from-[rgb(var(--color-bg-secondary))] to-[rgb(var(--color-bg-primary))]
                 transition-all duration-200 ease-out
                 ${showHeader() ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-full pointer-events-none'}`}
      >
        <div class="w-full px-4 md:px-6 pt-3 pb-2 flex items-center justify-between gap-3">
          <div class="flex items-center gap-2 min-w-0 select-none">
            <img src="/logo.png" alt="FaeHive Logo" class="w-8 h-8 shrink-0" />
            <span class="text-lg font-semibold text-[rgb(var(--color-text-primary))] truncate">FaeHive</span>
          </div>
          <a
            href="/"
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.currentTarget.blur()}
            class="inline-flex items-center justify-center shrink-0
                   text-sm md:text-base font-medium px-4 py-2 rounded-lg
                   bg-black hover:bg-neutral-800 active:bg-neutral-900 active:scale-[0.98]
                   border border-black
                   text-white
                   transition-all duration-150 ease
                   shadow-sm hover:shadow
                   focus:outline-none focus:ring-2 focus:ring-black/40 focus:ring-offset-2"
          >
            前往主页
          </a>
        </div>
        <div class="bg-[rgb(var(--color-bg-primary))]/90 backdrop-blur-sm border-b border-[rgb(var(--color-border))] shadow-sm">
          <div class="max-w-[960px] mx-auto px-4 pb-3">
            <div class="rounded-b-2xl px-4 pt-2 pb-3">
              <h1 class="text-2xl font-semibold text-[rgb(var(--color-text-primary))] truncate">{headerTitle()}</h1>
              <Show when={sessionDateText()}>
                <div class="text-sm text-[rgb(var(--color-text-secondary))] mt-1">{sessionDateText()}</div>
              </Show>
            </div>
          </div>
        </div>
      </header>

      <main
        class="flex-1 min-h-0 overflow-y-auto transition-[padding-top,padding-bottom] duration-200 ease-out"
        style={{
          'padding-top': showHeader()
            ? `${Math.max(headerHeight() || 0, 190)}px`
            : '16px',
          'padding-bottom': showFooter()
            ? `${Math.max(footerHeight() || 0, 64)}px`
            : '16px',
        }}
        onScroll={handleScroll}
      >
        <div class="max-w-[960px] mx-auto px-4 pb-8 space-y-6">
          <Show when={!shareData.loading} fallback={<div class="text-sm text-[rgb(var(--color-text-secondary))]">正在加载分享内容...</div>}>
            <Show
              when={shareData()?.status === 'ok'}
              fallback={
                <Show
                  when={shareData()?.status === 'invalid'}
                  fallback={
                    <div class="glass-sm rounded-2xl p-10 text-center">
                      <h2 class="text-lg font-semibold text-[rgb(var(--color-text-primary))] mb-2">加载失败</h2>
                      <p class="text-sm text-[rgb(var(--color-text-secondary))]">{shareData()?.errorMessage || '请稍后重试'}</p>
                    </div>
                  }
                >
                  <div class="glass-sm rounded-2xl p-10 text-center">
                    <div class="mx-auto w-14 h-14 rounded-full bg-white/70 flex items-center justify-center mb-4">
                      <svg class="w-7 h-7 text-[rgb(var(--color-text-secondary))]" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13.828 10.172a4 4 0 00-5.656 5.656m1.414-7.07l1.414-1.415a4 4 0 115.657 5.657l-1.415 1.414m-7.071 1.414L6.757 17.24a4 4 0 105.657 5.657l1.414-1.415" />
                      </svg>
                    </div>
                    <h2 class="text-lg font-semibold text-[rgb(var(--color-text-primary))] mb-2">链接已失效</h2>
                    <p class="text-sm text-[rgb(var(--color-text-secondary))]">该分享链接可能已被删除，或对应会话已失效。</p>
                  </div>
                </Show>
              }
            >
              <div>
                <For each={parsedSnapshot().messages}>
                  {(message, index) => (
                    <MessageItem
                      message={message}
                      isLastMessage={index() === parsedSnapshot().messages.length - 1}
                      readonly={true}
                    />
                  )}
                </For>
              </div>
            </Show>
          </Show>
        </div>
      </main>

      <BackToTopButton
        show={showBackToTop()}
        onClick={() => {
          const mainEl = document.querySelector('main');
          if (mainEl) {
            (mainEl as HTMLElement).scrollTo({ top: 0, behavior: 'smooth' });
          }
        }}
        bottomClass="bottom-15"
      />

      <footer
        ref={(el) => {
          footerRef = el as HTMLElement | undefined;
        }}
        class={`fixed inset-x-0 bottom-0 z-20 border-t border-[rgb(var(--color-border))] bg-[rgb(var(--color-bg-secondary))]
                 transition-all duration-200 ease-out
                 ${showFooter() ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-full pointer-events-none'}`}
      >
        <div class="max-w-[960px] mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <div class="flex items-center gap-2 min-w-0 select-none">
            <img src="/logo.png" alt="FaeHive Logo" class="w-6 h-6 shrink-0" />
            <span class="text-sm text-[rgb(var(--color-text-secondary))] truncate">飞虎互动</span>
          </div>
          <div class="flex items-center gap-3">
            <For each={COMMUNITY_LINKS}>
              {(link) => (
                <a
                  href={link.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  class="text-sm text-[rgb(var(--color-text-secondary))]
                         hover:text-[rgb(var(--color-text-primary))]
                         underline underline-offset-2
                         transition-colors duration-150 ease
                         focus:outline-none focus:ring-2 focus:ring-[rgb(var(--color-focus))] focus:ring-offset-2 rounded-sm"
                >
                  {link.label}
                </a>
              )}
            </For>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default ShareViewPage;

