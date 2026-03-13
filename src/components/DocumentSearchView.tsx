// 用户侧文档检索视图：搜索框（防抖）+ 标签筛选 + 刷新 + 表格（标题、标签、操作仅下载）

import type { Component } from 'solid-js';
import { createEffect, createMemo, createResource, createSignal, For, Show, onCleanup, onMount } from 'solid-js';
import { FiRefreshCw, FiDownload } from 'solid-icons/fi';
import { VsClearAll } from 'solid-icons/vs';
import { fetchDocumentPage, openDocumentDownload } from '../services/knowledgeService';
import { fetchTags } from '../services/tagService';
import { showToast } from '../stores/toastStore';
import type { DocumentItem } from '../types/knowledge';
import { Select, SelectContent, SelectItem, SelectTrigger } from './ui/Select';
import { DOCUMENT_LIST_PAGE_SIZE } from '../constants';
import DateTimeDisplay from './DateTimeDisplay';

const DEBOUNCE_MS = 350;

interface DocumentSearchViewProps {
  onClose: () => void;
}

const DocumentSearchView: Component<DocumentSearchViewProps> = (props) => {
  const [searchInput, setSearchInput] = createSignal('');
  const [searchKeyword, setSearchKeyword] = createSignal('');
  const [searchDebouncing, setSearchDebouncing] = createSignal(false);
  const [tagId, setTagId] = createSignal<number | null>(null);
  const [showBackToTop, setShowBackToTop] = createSignal(false);

  let scrollEl: HTMLDivElement | undefined;
  let debounceTimer: number | undefined;

  onMount(() => {
    const el = scrollEl;
    if (!el) return;
    const onScroll = () => setShowBackToTop(el.scrollTop > 200);
    onScroll();
    el.addEventListener('scroll', onScroll, { passive: true });
    onCleanup(() => el.removeEventListener('scroll', onScroll));
  });

  const onSearchInput = (value: string) => {
    setSearchInput(value);
    setSearchDebouncing(true);
    if (debounceTimer) window.clearTimeout(debounceTimer);
    debounceTimer = window.setTimeout(() => {
      setSearchKeyword(value);
      setSearchDebouncing(false);
    }, DEBOUNCE_MS);
  };

  /** 分段查询：累积列表、下一页索引、总数、加载态 */
  const [accumulatedList, setAccumulatedList] = createSignal<DocumentItem[]>([]);
  const [nextPage, setNextPage] = createSignal(0);
  const [total, setTotal] = createSignal(0);
  const [loading, setLoading] = createSignal(false);
  const [loadingInitial, setLoadingInitial] = createSignal(true);

  const hasMore = createMemo(() => accumulatedList().length < total());

  let loadVersion = 0;
  const loadInitial = async () => {
    const version = ++loadVersion;
    setLoadingInitial(true);
    setAccumulatedList([]);
    setNextPage(0);
    setTotal(0);
    try {
      const result = await fetchDocumentPage({
        page: 0,
        size: DOCUMENT_LIST_PAGE_SIZE,
        keyword: searchKeyword()?.trim() || undefined,
        tagId: tagId() ?? undefined,
      });
      if (version !== loadVersion) return;
      setAccumulatedList(result.list);
      setTotal(result.total);
      setNextPage(1);
    } finally {
      if (version === loadVersion) setLoadingInitial(false);
    }
  };

  const loadMore = async () => {
    if (loading() || !hasMore()) return;
    const page = nextPage();
    setLoading(true);
    try {
      const result = await fetchDocumentPage({
        page,
        size: DOCUMENT_LIST_PAGE_SIZE,
        keyword: searchKeyword()?.trim() || undefined,
        tagId: tagId() ?? undefined,
      });
      setAccumulatedList((prev) => [...prev, ...result.list]);
      setTotal(result.total);
      setNextPage(page + 1);
    } finally {
      setLoading(false);
    }
  };

  createEffect(() => {
    searchKeyword();
    tagId();
    loadInitial();
  });

  const [tagsResource, { refetch: refetchTags }] = createResource(() => 1, () => fetchTags());
  const tags = () => tagsResource() ?? [];

  const filterTagOptions = createMemo(() => [
    { value: '', label: '全部' },
    ...tags().map((t) => ({ value: String(t.id), label: t.name })),
  ]);
  const filterTagLabel = createMemo(() => {
    const id = tagId();
    if (id == null) return '全部';
    return tags().find((t) => t.id === id)?.name ?? '全部';
  });

  const sortedList = createMemo(() => {
    const list = accumulatedList();
    return [...list].sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  });

  const handleDownload = (doc: DocumentItem) => {
    openDocumentDownload(doc.id).catch(() => showToast('下载失败', 'error', 2500));
  };

  const handleRefresh = () => {
    loadInitial();
    refetchTags();
  };

  let sentinelEl: HTMLDivElement | undefined;
  onMount(() => {
    const sentinel = sentinelEl;
    const scrollContainer = scrollEl;
    if (!sentinel || !scrollContainer) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries[0]?.isIntersecting) return;
        if (hasMore() && !loading()) loadMore();
      },
      { root: scrollContainer, rootMargin: '100px', threshold: 0 }
    );
    observer.observe(sentinel);
    onCleanup(() => observer.disconnect());
  });

  const scrollToTop = () => {
    scrollEl?.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleClearSearch = () => {
    if (debounceTimer) window.clearTimeout(debounceTimer);
    debounceTimer = undefined;
    setSearchInput('');
    setSearchKeyword('');
    setSearchDebouncing(false);
  };

  return (
    <div class="flex flex-col h-full overflow-hidden bg-[rgb(var(--color-bg-secondary))] relative">
      {/* 可滚动主体：搜索栏垂直居中 + 下方列表 */}
      <div
        ref={(el) => { scrollEl = el; }}
        class="flex-1 min-h-0 overflow-y-auto flex flex-col"
      >
        {/* 顶部留白：日期时间垂直居中 + 使搜索栏在首屏垂直居中 */}
        <div style={{ 'min-height': 'calc(50vh - 4rem)' }} class="shrink-0 flex flex-col items-center justify-center px-4 py-6">
          <DateTimeDisplay />
        </div>

        {/* 搜索栏：水平居中 */}
        <div class="shrink-0 flex justify-center px-4 pt-6 pb-4">
          <div class="w-full max-w-2xl flex items-center gap-2 mx-auto">
            <input
              type="text"
              value={searchInput()}
              onInput={(e) => onSearchInput(e.currentTarget.value)}
              placeholder="搜索文档标题…"
              class="flex-1 min-h-[48px] px-4 rounded-xl sm:rounded-2xl border-2 border-gray-400 bg-gray-100/80 text-[rgb(var(--color-text-primary))] placeholder:text-[rgb(var(--color-text-tertiary))] focus:outline-none focus:ring-2 focus:ring-gray-400 focus:ring-offset-0"
              aria-label="搜索文档标题"
            />
<Show when={searchInput().trim().length > 0}>
            <button
              type="button"
              onClick={(e) => { handleClearSearch(); e.currentTarget.blur(); }}
              class="shrink-0 p-2.5 rounded-xl border border-white/30 bg-white/60 text-[rgb(var(--color-text-primary))] hover:bg-white/80 focus:outline-none focus:ring-2 focus:ring-[rgb(var(--color-focus))]"
              aria-label="清空搜索"
            >
              <VsClearAll class="w-5 h-5" />
            </button>
          </Show>
        </div>
        </div>

        {/* 下方列表区域：工具栏 + 表格 */}
        <div class="shrink-0 flex flex-col min-h-0">
        {/* 工具栏：标签筛选 + 刷新 */}
        <div class="shrink-0 flex flex-wrap items-center gap-2 px-4 pb-3">
          <Select
            value={tagId() != null ? String(tagId()) : ''}
            onValueChange={(v) => setTagId(v === '' ? null : Number(v))}
          >
            <SelectTrigger class="w-full max-w-[140px]" id="doc-search-filter-tag">
              <span class="block truncate text-left">{filterTagLabel()}</span>
            </SelectTrigger>
            <SelectContent>
              <For each={filterTagOptions()}>
                {(opt) => <SelectItem value={opt.value}>{opt.label}</SelectItem>}
              </For>
            </SelectContent>
          </Select>
          <button
            type="button"
            onClick={(e) => { handleRefresh(); e.currentTarget.blur(); }}
            class="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-[rgb(var(--color-border))] text-sm text-[rgb(var(--color-text-primary))] hover:bg-[rgb(var(--color-bg-tertiary))] transition-colors focus:outline-none focus:ring-2 focus:ring-[rgb(var(--color-focus))] ml-auto"
            aria-label="刷新列表"
          >
            <FiRefreshCw class="w-4 h-4" />
            刷新
          </button>
        </div>

        {/* 表格：横向表头 + 表体（随内容撑开，整页滚动） */}
        <div class="shrink-0 px-4 pb-4">
          <div class="rounded-xl border border-[rgb(var(--color-border))] bg-[rgb(var(--color-bg-primary))] overflow-hidden">
            <div class="overflow-x-auto">
              <table class="w-full border-collapse text-sm">
                <thead>
                  <tr class="border-b border-[rgb(var(--color-border))] text-left text-[rgb(var(--color-text-primary))] font-semibold">
                    <th class="px-4 py-3 min-w-[200px] bg-[rgb(var(--color-bg-tertiary))] sticky top-0 z-[1]">标题</th>
                    <th class="px-4 py-3 w-[120px] bg-[rgb(var(--color-bg-tertiary))] sticky top-0 z-[1]">标签</th>
                    <th class="px-4 py-3 w-[100px] bg-[rgb(var(--color-bg-tertiary))] sticky top-0 z-[1]">操作</th>
                  </tr>
                </thead>
                <tbody class="text-[rgb(var(--color-text-primary))]">
                  <Show
                    when={!searchDebouncing()}
                    fallback={
                      <tr>
                        <td colSpan={3} class="px-4 py-8 text-center text-[rgb(var(--color-text-secondary))]" role="status">搜索中…</td>
                      </tr>
                    }
                  >
                    {/* 仅初次加载无数据时显示「加载中」；refetch 时保留当前列表避免整页回顶 */}
                    <Show
                      when={loadingInitial() && accumulatedList().length === 0}
                      fallback={
                        <Show
                          when={sortedList().length > 0}
                          fallback={
                            <tr>
                              <td colSpan={3} class="px-4 py-8 text-center text-[rgb(var(--color-text-secondary))]">暂无文档</td>
                            </tr>
                          }
                        >
                          <For each={sortedList()}>
                            {(doc) => (
                              <tr class="border-b border-[rgb(var(--color-border))] hover:bg-[rgb(var(--color-bg-tertiary))]">
                                <td class="px-4 py-2.5 truncate max-w-0" title={doc.title}>{doc.title}</td>
                                <td class="px-4 py-2.5 truncate text-[rgb(var(--color-text-secondary))]">{doc.tagName ?? '—'}</td>
                                <td class="px-4 py-2.5">
                                  <button
                                    type="button"
                                    onClick={(e) => { handleDownload(doc); e.currentTarget.blur(); }}
                                    class="p-1.5 rounded-lg text-[rgb(var(--color-text-secondary))] hover:bg-white/60 hover:text-[rgb(var(--color-text-primary))] focus:outline-none focus:ring-2 focus:ring-[rgb(var(--color-focus))]"
                                    title="下载"
                                    aria-label={`下载 ${doc.title}`}
                                  >
                                    <FiDownload class="w-4 h-4" />
                                  </button>
                                </td>
                              </tr>
                            )}
                          </For>
                        </Show>
                      }
                    >
                      <tr>
                        <td colSpan={3} class="px-4 py-8 text-center text-[rgb(var(--color-text-secondary))]" role="status">加载中…</td>
                      </tr>
                    </Show>
                  </Show>
                </tbody>
              </table>
            </div>
          </div>
        </div>
        {/* 触底加载更多：观察此节点进入视口时请求下一页 */}
        <div ref={(el) => { sentinelEl = el; }} class="py-3 flex justify-center text-sm text-[rgb(var(--color-text-tertiary))]" role="status">
          {loading() && hasMore() ? '加载更多…' : '\u00A0'}
        </div>
        </div>
      </div>

      {/* 回到顶部：右下角悬浮，滚动后显示 */}
      <Show when={showBackToTop()}>
        <button
          type="button"
          onClick={(e) => { scrollToTop(); e.currentTarget.blur(); }}
          class="fixed right-6 bottom-6 z-10 w-12 h-12 rounded-full bg-white/90 shadow-lg border border-[rgb(var(--color-border))] flex items-center justify-center text-black hover:bg-white focus:outline-none focus:ring-2 focus:ring-[rgb(var(--color-focus))]"
          style={{ 'margin-bottom': 'env(safe-area-inset-bottom, 0)' }}
          aria-label="回到顶部"
        >
          {/* 黑色实心等边三角形（尖朝上） */}
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" class="text-black" aria-hidden="true">
            <path d="M12 4L2.76 20L21.24 20L12 4z" fill="currentColor" />
          </svg>
        </button>
      </Show>
    </div>
  );
};

export default DocumentSearchView;
