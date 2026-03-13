import type { Component } from 'solid-js';
import { createEffect, createMemo, createResource, createSignal, For, Show, onCleanup, onMount } from 'solid-js';
import { FiPlus, FiSettings, FiDownload, FiX, FiRefreshCw, FiEdit2, FiTrash2 } from 'solid-icons/fi';
import {
  fetchDocumentPage,
  openDocumentDownload,
  createDocument,
  uploadDocumentFiles,
  updateDocument,
  deleteDocument,
} from '../../services/knowledgeService';
import { fetchTags, createTag, renameTag, deleteTag } from '../../services/tagService';
import type { DocumentItem } from '../../types/knowledge';
import type { TagItem } from '../../types/knowledgeTag';
import UploadConfigModal from './UploadConfigModal';
import { showToast } from '../../stores/toastStore';
import { Select, SelectContent, SelectItem, SelectTrigger } from '../ui/Select';
import { DOCUMENT_LIST_PAGE_SIZE, MAX_UPLOAD_FILES } from '../../constants';

function formatDateTime(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleString('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
  } catch {
    return iso;
  }
}

const AdminDocumentsSection: Component = () => {
  const [uploadConfigOpen, setUploadConfigOpen] = createSignal(false);
  /** 当前上传目标标签 id，null 表示使用默认标签（未分类） */
  const [uploadTagId, setUploadTagId] = createSignal<number | null>(null);
  /** 按标签筛选：选中的标签 id，null 表示「全部」不传 tagId */
  const [filterTagId, setFilterTagId] = createSignal<number | null>(null);
  const [createTagOpen, setCreateTagOpen] = createSignal(false);
  const [createTagDraft, setCreateTagDraft] = createSignal('');
  const [manageTagsOpen, setManageTagsOpen] = createSignal(false);
  /** 修改标签弹窗：当前要改的文档，null 表示关闭 */
  const [changeTagDoc, setChangeTagDoc] = createSignal<DocumentItem | null>(null);
  /** 修改标签弹窗内选中的 tagId */
  const [changeTagSelectedId, setChangeTagSelectedId] = createSignal<number | null>(null);
  /** 管理标签：正在编辑名称的 tag id，null 表示未在编辑 */
  const [editingTagId, setEditingTagId] = createSignal<number | null>(null);
  const [editingTagName, setEditingTagName] = createSignal('');
  /** 删除文档确认弹窗 */
  const [deleteDoc, setDeleteDoc] = createSignal<DocumentItem | null>(null);
  const [deleting, setDeleting] = createSignal(false);
  const [uploading, setUploading] = createSignal(false);
  /** 当前正在上传的文件名列表（选择后展示，上传完成后清空） */
  const [uploadingFileNames, setUploadingFileNames] = createSignal<string[]>([]);
  /** 文档名称搜索输入值（即时） */
  const [searchInput, setSearchInput] = createSignal('');
  /** 实际用于请求的搜索关键词（防抖 1 秒后更新） */
  const [searchKeyword, setSearchKeyword] = createSignal('');
  /** 是否处于防抖等待中（用户刚输入，尚未真正发起搜索） */
  const [searchDebouncing, setSearchDebouncing] = createSignal(false);

  let searchDebounceTimer: number | undefined;
  const DEBOUNCE_MS = 1000;

  const onSearchInput = (value: string) => {
    setSearchInput(value);
    setSearchDebouncing(true);
    if (searchDebounceTimer) window.clearTimeout(searchDebounceTimer);
    searchDebounceTimer = window.setTimeout(() => {
      setSearchKeyword(searchInput());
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
        tagId: filterTagId() ?? undefined,
        keyword: searchKeyword()?.trim() || undefined,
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
        tagId: filterTagId() ?? undefined,
        keyword: searchKeyword()?.trim() || undefined,
      });
      setAccumulatedList((prev) => [...prev, ...result.list]);
      setTotal(result.total);
      setNextPage(page + 1);
    } finally {
      setLoading(false);
    }
  };

  createEffect(() => {
    filterTagId();
    searchKeyword();
    loadInitial();
  });

  /** 标签列表：进入文档管理即请求，refetch 在任意时机都有效（Solid 下 source 为 falsy 时 refetch 不会发请求，故用常真 source） */
  const [tagsResource, { refetch: refetchTags }] = createResource(() => 1, () => fetchTags());
  const tags = () => tagsResource() ?? [];
  /** 打开修改标签弹窗时，若 tags 已加载且未选则用文档当前 tagId 或默认标签 */
  createEffect(() => {
    const doc = changeTagDoc();
    const list = tags();
    if (!doc || list.length === 0) return;
    const current = changeTagSelectedId();
    if (current !== null && current !== undefined) return;
    const defaultId = list.find((t) => t.isDefault)?.id ?? list[0]?.id ?? null;
    setChangeTagSelectedId(doc.tagId ?? defaultId);
  });
  const sortedList = createMemo(() => {
    const list = accumulatedList();
    return [...list].sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  });

  let listScrollEl: HTMLDivElement | undefined;
  let sentinelEl: HTMLDivElement | undefined;
  onMount(() => {
    const sentinel = sentinelEl;
    const scrollEl = listScrollEl;
    if (!sentinel || !scrollEl) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries[0]?.isIntersecting) return;
        if (hasMore() && !loading()) loadMore();
      },
      { root: scrollEl, rootMargin: '100px', threshold: 0 }
    );
    observer.observe(sentinel);
    onCleanup(() => observer.disconnect());
  });

  /** 默认标签 id（未分类），用于上传时未选标签时的 fallback */
  const defaultTagId = createMemo(() => tags().find((t) => t.isDefault)?.id ?? null);

  const handleDownload = (doc: DocumentItem) => {
    openDocumentDownload(doc.id).catch(() => showToast('下载失败', 'error', 2500));
  };

  const openDeleteModal = (doc: DocumentItem) => setDeleteDoc(doc);
  const closeDeleteModal = () => { setDeleteDoc(null); setDeleting(false); };
  const handleConfirmDelete = () => {
    const doc = deleteDoc();
    if (!doc || deleting()) return;
    setDeleting(true);
    deleteDocument(doc.id)
      .then(() => {
        showToast('已删除', 'success', 2000);
        closeDeleteModal();
        loadInitial();
      })
      .catch((err: Error) => {
        setDeleting(false);
        showToast(err.message || '删除失败', 'error', 2500);
      });
  };

  const openChangeTagModal = (doc: DocumentItem) => {
    setChangeTagDoc(doc);
    setChangeTagSelectedId(doc.tagId ?? null);
  };
  const closeChangeTagModal = () => {
    setChangeTagDoc(null);
    setChangeTagSelectedId(null);
  };
  const handleConfirmChangeTag = () => {
    const doc = changeTagDoc();
    const tagId = changeTagSelectedId();
    if (!doc || tagId == null) return;
    updateDocument(doc.id, { tagId })
      .then(() => {
        loadInitial();
        closeChangeTagModal();
        showToast('标签已更新', 'success', 2000);
      })
      .catch((err: Error) => showToast(err.message || '更新失败', 'error', 2500));
  };

  const handleCreateTag = () => {
    const trimmed = createTagDraft().trim();
    if (!trimmed) return;
    createTag(trimmed)
      .then((tag) => {
        setUploadTagId(tag.id);
        setCreateTagDraft('');
        setCreateTagOpen(false);
        refetchTags();
        showToast('标签已创建', 'success', 2000);
      })
      .catch((err: Error) => showToast(err.message || '创建失败', 'error', 2500));
  };

  /** 筛选下拉：全部 + 标签列表（按标签 id 筛，传 tagId）；派生状态用 createMemo */
  const filterTagOptions = createMemo(() => [
    { value: '', label: '全部' },
    ...tags().map((t) => ({ value: String(t.id), label: t.name })),
  ]);
  const filterTagLabel = createMemo(() => {
    const id = filterTagId();
    if (id == null) return '全部';
    return tags().find((t) => t.id === id)?.name ?? '全部';
  });

  const handleRenameTag = (tag: TagItem, newName: string) => {
    const name = newName.trim();
    if (!name || name === tag.name) {
      setEditingTagId(null);
      return;
    }
    renameTag(tag.id, name)
      .then(() => {
        setEditingTagId(null);
        refetchTags();
        loadInitial();
        showToast('已重命名', 'success', 2000);
      })
      .catch((err: Error) => showToast(err.message || '重命名失败', 'error', 2500));
  };
  const handleDeleteTag = (tag: TagItem) => {
    if (!confirm(`确定删除标签「${tag.name}」？`)) return;
    deleteTag(tag.id)
      .then(() => {
        refetchTags();
        showToast('已删除', 'success', 2000);
      })
      .catch((err: Error) => showToast(err.message || '删除失败', 'error', 2500));
  };

  const handleFileSelect = async (e: Event) => {
    const input = e.currentTarget as HTMLInputElement;
    const files = input.files;
    if (!files?.length) return;
    const fileList = Array.from(files);
    if (fileList.length > MAX_UPLOAD_FILES) {
      input.value = '';
      showToast(`最多同时上传 ${MAX_UPLOAD_FILES} 个文件，当前已选 ${fileList.length} 个`, 'error', 3500);
      return;
    }
    setUploadingFileNames(fileList.map((f) => f.name));
    setUploading(true);
    /** 上传配置里选中的标签 id，未选则用默认标签（未分类）；有值则传给创建文档接口 */
    const tagIdToSend = uploadTagId() ?? defaultTagId();
    try {
      const list = await uploadDocumentFiles(fileList);
      for (const item of list) {
        const payload: Parameters<typeof createDocument>[0] = {
          title: item.fileName ?? '未命名',
          bucket: item.bucket,
          objectKey: item.objectKey,
          fileName: item.fileName,
          fileSize: item.size,
          fileContentType: item.contentType,
        };
        if (tagIdToSend != null) payload.tagId = tagIdToSend;
        await createDocument(payload);
      }
      loadInitial();
      if (list.length) showToast(`成功上传 ${list.length} 个文件`, 'success', 2500);
    } catch (err) {
      showToast(err instanceof Error ? err.message : '上传失败', 'error', 2500);
    } finally {
      setUploading(false);
      setUploadingFileNames([]);
      input.value = '';
    }
  };

  const handleUploadConfigAddNewTag = async (name: string): Promise<number> => {
    try {
      const tag = await createTag(name);
      await refetchTags();
      showToast('标签已创建', 'success', 2000);
      return tag.id;
    } catch (err) {
      showToast(err instanceof Error ? err.message : '创建失败', 'error', 2500);
      throw err;
    }
  };

  const handleUploadConfigSave = (tagId: number | null) => {
    setUploadTagId(tagId);
    setUploadConfigOpen(false);
  };
  const handleUploadConfigCancel = () => {
    setUploadConfigOpen(false);
  };

  return (
    <div class="space-y-4">
      {/* 顶部右侧：上传配置按钮（无图标） */}
      <div class="flex justify-end">
        <button
          type="button"
          onClick={(e) => { setUploadConfigOpen(true); refetchTags(); e.currentTarget.blur(); }}
          class="px-4 py-2 rounded-xl bg-[rgb(var(--color-primary))] text-white text-sm font-medium hover:bg-[rgb(var(--color-primary-hover))] active:scale-[0.98] transition-all duration-150 ease focus:outline-none focus:ring-2 focus:ring-[rgb(var(--color-focus))] focus:ring-offset-2"
        >
          上传配置
        </button>
      </div>

      <Show when={uploadConfigOpen()}>
        <UploadConfigModal
          open={uploadConfigOpen()}
          selectedTagId={uploadTagId()}
          tags={tags()}
          onSave={handleUploadConfigSave}
          onCancel={handleUploadConfigCancel}
          onAddNewTag={handleUploadConfigAddNewTag}
        />
      </Show>

      {/* 独占一行：大区域 +上传文件（点击选文件 → 上传接口 → 创建文档） */}
      <input
        type="file"
        multiple
        accept="*/*"
        class="hidden"
        id="admin-docs-upload-input"
        onChange={handleFileSelect}
      />
      <label
        for="admin-docs-upload-input"
        class="w-full rounded-xl border-2 border-dashed border-[rgb(var(--color-border))] bg-[rgb(var(--color-bg-tertiary))] flex flex-col items-center justify-center gap-1 px-4 py-3 transition-colors duration-150 ease hover:border-[rgb(var(--color-border-hover))] cursor-pointer min-h-[100px]"
        classList={{ 'pointer-events-none opacity-70': uploading() }}
      >
        <Show
          when={uploading()}
          fallback={<span class="text-base font-medium text-[rgb(var(--color-text-secondary))]">+ 上传文件（支持单文件或批量最多{MAX_UPLOAD_FILES}个文件上传）</span>}
        >
          <span class="text-base font-medium text-[rgb(var(--color-text-secondary))]">正在上传中…</span>
          <span class="text-sm text-[rgb(var(--color-text-tertiary))] truncate max-w-full text-center" title={uploadingFileNames().join('、')}>
            {uploadingFileNames().length <= 3
              ? uploadingFileNames().join('、')
              : `${uploadingFileNames().slice(0, 2).join('、')} 等 ${uploadingFileNames().length} 个文件`}
          </span>
        </Show>
      </label>

      {/* 操作栏：搜索、创建标签、筛选标签、管理标签（左） + 刷新（右） */}
      <div class="flex flex-wrap items-center gap-2">
        <input
          type="text"
          value={searchInput()}
          onInput={(e) => onSearchInput(e.currentTarget.value)}
          placeholder="搜索文档名称"
          class="w-40 px-3 py-2 rounded-lg border border-[rgb(var(--color-border))] bg-[rgb(var(--color-bg-primary))] text-sm text-[rgb(var(--color-text-primary))] placeholder:text-[rgb(var(--color-text-tertiary))] focus:outline-none focus:ring-2 focus:ring-[rgb(var(--color-focus))]"
        />
        <button
          type="button"
          onClick={(e) => { setCreateTagOpen(true); e.currentTarget.blur(); }}
          class="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-[rgb(var(--color-border))] text-sm text-[rgb(var(--color-text-primary))] hover:bg-[rgb(var(--color-bg-tertiary))] transition-colors focus:outline-none focus:ring-2 focus:ring-[rgb(var(--color-focus))]"
        >
          <FiPlus class="w-4 h-4" />
          创建标签
        </button>
        <Select
          value={filterTagId() != null ? String(filterTagId()) : ''}
          onValueChange={(v) => setFilterTagId(v === '' ? null : Number(v))}
        >
          <SelectTrigger class="w-full max-w-[140px]" id="admin-docs-filter-tag">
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
          onClick={(e) => { setManageTagsOpen(true); refetchTags(); e.currentTarget.blur(); }}
          class="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-[rgb(var(--color-border))] text-sm text-[rgb(var(--color-text-primary))] hover:bg-[rgb(var(--color-bg-tertiary))] transition-colors focus:outline-none focus:ring-2 focus:ring-[rgb(var(--color-focus))]"
        >
          <FiSettings class="w-4 h-4" />
          管理标签
        </button>
        <button
          type="button"
          onClick={(e) => { loadInitial(); e.currentTarget.blur(); }}
          class="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-[rgb(var(--color-border))] text-sm text-[rgb(var(--color-text-primary))] hover:bg-[rgb(var(--color-bg-tertiary))] transition-colors focus:outline-none focus:ring-2 focus:ring-[rgb(var(--color-focus))] ml-auto"
        >
          <FiRefreshCw class="w-4 h-4" />
          刷新
        </button>
      </div>

      {/* 表头固定 + 表体滚动（外层横向滚动，确保小屏左右滑动时表头与表体同步移动） */}
      <div class="rounded-xl border border-[rgb(var(--color-border))] bg-[rgb(var(--color-bg-primary))] overflow-hidden flex flex-col min-h-0" style={{ 'max-height': 'calc(100vh - 320px)' }}>
        <div class="flex-1 min-h-0 overflow-x-auto">
          <div class="min-w-[920px] flex flex-col min-h-0">
            <div class="shrink-0 grid grid-cols-[minmax(300px,1fr)_120px_150px_150px_160px] gap-3 px-4 py-3 bg-[rgb(var(--color-bg-tertiary))] border-b border-[rgb(var(--color-border))] text-sm font-semibold text-[rgb(var(--color-text-primary))]">
              <span>标题</span>
              <span>标签</span>
              <span>上传时间</span>
              <span>更新时间</span>
              <span>操作</span>
            </div>
            <div ref={(el) => { listScrollEl = el; }} class="flex-1 min-h-0 overflow-y-auto overflow-x-hidden" style={{ 'scrollbar-gutter': 'stable' }}>
          <Show
            when={!searchDebouncing()}
            fallback={
              <div class="px-4 py-8 text-center text-sm text-[rgb(var(--color-text-secondary))]">搜索中…</div>
            }
          >
            {/* 仅初次加载无数据时显示「加载中」；refetch 时保留当前列表避免整页回顶 */}
            <Show
              when={loadingInitial() && accumulatedList().length === 0}
              fallback={
                <>
                  <Show
                    when={sortedList().length > 0}
                    fallback={
                      <div class="px-4 py-8 text-center text-sm text-[rgb(var(--color-text-secondary))]">暂无文档</div>
                    }
                  >
                    <For each={sortedList()}>
                      {(doc) => (
                        <div class="grid grid-cols-[minmax(300px,1fr)_120px_150px_150px_160px] gap-3 px-4 py-2.5 border-b border-[rgb(var(--color-border))] text-sm text-[rgb(var(--color-text-primary))] items-center hover:bg-[rgb(var(--color-bg-tertiary))]">
                          <span class="truncate" title={doc.title}>{doc.title}</span>
                          <span class="truncate text-[rgb(var(--color-text-secondary))]">{doc.tagName ?? doc.source ?? '—'}</span>
                          <span class="text-[rgb(var(--color-text-secondary))]">{doc.createdAt ? formatDateTime(doc.createdAt) : '—'}</span>
                          <span class="text-[rgb(var(--color-text-secondary))]">{formatDateTime(doc.updatedAt)}</span>
                          <div class="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={(e) => { openChangeTagModal(doc); e.currentTarget.blur(); }}
                              class="p-1.5 rounded-lg text-[rgb(var(--color-text-secondary))] hover:bg-white/60 hover:text-[rgb(var(--color-text-primary))] focus:outline-none focus:ring-2 focus:ring-[rgb(var(--color-focus))]"
                              title="修改标签"
                            >
                              <FiEdit2 class="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => { handleDownload(doc); e.currentTarget.blur(); }}
                              class="p-1.5 rounded-lg text-[rgb(var(--color-text-secondary))] hover:bg-white/60 hover:text-[rgb(var(--color-text-primary))] focus:outline-none focus:ring-2 focus:ring-[rgb(var(--color-focus))]"
                              title="下载"
                            >
                              <FiDownload class="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => { openDeleteModal(doc); e.currentTarget.blur(); }}
                              class="p-1.5 rounded-lg text-[rgb(var(--color-text-secondary))] hover:bg-white/60 hover:text-red-600 focus:outline-none focus:ring-2 focus:ring-[rgb(var(--color-focus))]"
                              title="删除"
                            >
                              <FiTrash2 class="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      )}
                    </For>
                    {/* 触底加载更多：观察此节点进入视口时请求下一页 */}
                    <Show when={hasMore()}>
                      <div ref={(el) => { sentinelEl = el; }} class="py-3 flex justify-center text-sm text-[rgb(var(--color-text-tertiary))]" role="status">
                        {loading() ? '加载更多…' : '\u00A0'}
                      </div>
                    </Show>
                  </Show>
                </>
              }
            >
              <div class="px-4 py-8 text-center text-sm text-[rgb(var(--color-text-secondary))]">加载中…</div>
            </Show>
          </Show>
            </div>
          </div>
        </div>
      </div>

      {/* 创建标签弹窗 */}
      <Show when={createTagOpen()}>
        <div
          class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/20 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div
            class="w-full max-w-sm rounded-2xl bg-[rgb(var(--color-bg-primary))] border border-[rgb(var(--color-border))] shadow-xl p-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div class="flex items-center justify-between mb-3">
              <h3 class="text-base font-semibold text-[rgb(var(--color-text-primary))]">创建标签</h3>
              <button
                type="button"
                onClick={() => { setCreateTagOpen(false); setCreateTagDraft(''); }}
                class="p-1.5 rounded-lg text-[rgb(var(--color-text-secondary))] hover:bg-[rgb(var(--color-bg-tertiary))]"
                aria-label="关闭"
              >
                <FiX class="w-5 h-5" />
              </button>
            </div>
            <input
              type="text"
              value={createTagDraft()}
              onInput={(e) => setCreateTagDraft(e.currentTarget.value)}
              placeholder="输入新标签名称"
              maxLength={255}
              class="w-full px-3 py-2 rounded-lg border border-[rgb(var(--color-border))] bg-[rgb(var(--color-bg-primary))] text-sm mb-3 focus:outline-none focus:ring-2 focus:ring-[rgb(var(--color-focus))]"
            />
            <div class="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => { setCreateTagOpen(false); setCreateTagDraft(''); }}
                class="px-3 py-1.5 text-sm rounded-lg border border-[rgb(var(--color-border))] text-[rgb(var(--color-text-secondary))] hover:bg-[rgb(var(--color-bg-tertiary))]"
              >
                取消
              </button>
              <button
                type="button"
                onClick={handleCreateTag}
                disabled={!createTagDraft().trim()}
                class="px-3 py-1.5 text-sm rounded-lg bg-[rgb(var(--color-primary))] text-white disabled:opacity-50"
              >
                确定
              </button>
            </div>
          </div>
        </div>
      </Show>

      {/* 删除文档确认弹窗 */}
      <Show when={deleteDoc()}>
        <div
          class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/20 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div
            class="w-full max-w-sm rounded-2xl bg-[rgb(var(--color-bg-primary))] border border-[rgb(var(--color-border))] shadow-xl p-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div class="flex items-center justify-between mb-2">
              <h3 class="text-base font-semibold text-[rgb(var(--color-text-primary))]">确认删除</h3>
              <button
                type="button"
                onClick={closeDeleteModal}
                class="p-1.5 rounded-lg text-[rgb(var(--color-text-secondary))] hover:bg-[rgb(var(--color-bg-tertiary))]"
                aria-label="关闭"
              >
                <FiX class="w-5 h-5" />
              </button>
            </div>
            <p class="text-sm text-[rgb(var(--color-text-secondary))] mb-4">
              确认删除文档「{deleteDoc()?.title}」？此操作不可撤销。
            </p>
            <div class="flex justify-end gap-2">
              <button
                type="button"
                onClick={closeDeleteModal}
                disabled={deleting()}
                class="px-3 py-1.5 text-sm rounded-lg border border-[rgb(var(--color-border))] text-[rgb(var(--color-text-secondary))] hover:bg-[rgb(var(--color-bg-tertiary))] disabled:opacity-50"
              >
                取消
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={deleting()}
                class="px-3 py-1.5 text-sm rounded-lg bg-red-600 text-white hover:bg-red-700 disabled:opacity-50"
              >
                {deleting() ? '删除中…' : '删除'}
              </button>
            </div>
          </div>
        </div>
      </Show>

      {/* 修改标签弹窗 */}
      <Show when={changeTagDoc()}>
        <div
          class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/20 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div
            class="w-full max-w-sm rounded-2xl bg-[rgb(var(--color-bg-primary))] border border-[rgb(var(--color-border))] shadow-xl p-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div class="flex items-center justify-between mb-3">
              <h3 class="text-base font-semibold text-[rgb(var(--color-text-primary))]">修改标签</h3>
              <button
                type="button"
                onClick={closeChangeTagModal}
                class="p-1.5 rounded-lg text-[rgb(var(--color-text-secondary))] hover:bg-[rgb(var(--color-bg-tertiary))]"
                aria-label="关闭"
              >
                <FiX class="w-5 h-5" />
              </button>
            </div>
            <Show when={tagsResource.loading} fallback={null}>
              <p class="text-sm text-[rgb(var(--color-text-tertiary))] mb-2">加载标签中…</p>
            </Show>
            <Show when={!tagsResource.loading && tags().length > 0}>
              <Select
                value={changeTagSelectedId() != null ? String(changeTagSelectedId()) : ''}
                onValueChange={(v) => setChangeTagSelectedId(v === '' ? null : Number(v))}
              >
                <SelectTrigger class="w-full mb-3" id="change-tag-select">
                  <span class="block truncate text-left">
                    {tags().find((t) => t.id === changeTagSelectedId())?.name ?? '请选择标签'}
                  </span>
                </SelectTrigger>
                <SelectContent>
                  <For each={tags()}>
                    {(t) => <SelectItem value={String(t.id)}>{t.name}</SelectItem>}
                  </For>
                </SelectContent>
              </Select>
            </Show>
            <div class="flex justify-end gap-2">
              <button
                type="button"
                onClick={closeChangeTagModal}
                class="px-3 py-1.5 text-sm rounded-lg border border-[rgb(var(--color-border))] text-[rgb(var(--color-text-secondary))] hover:bg-[rgb(var(--color-bg-tertiary))]"
              >
                取消
              </button>
              <button
                type="button"
                onClick={handleConfirmChangeTag}
                disabled={changeTagSelectedId() == null}
                class="px-3 py-1.5 text-sm rounded-lg bg-[rgb(var(--color-primary))] text-white disabled:opacity-50"
              >
                确定
              </button>
            </div>
          </div>
        </div>
      </Show>

      {/* 管理标签弹窗 */}
      <Show when={manageTagsOpen()}>
        <div
          class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/20 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div
            class="w-full max-w-sm rounded-2xl bg-[rgb(var(--color-bg-primary))] border border-[rgb(var(--color-border))] shadow-xl p-4 max-h-[70vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div class="flex items-center justify-between mb-3 shrink-0">
              <h3 class="text-base font-semibold text-[rgb(var(--color-text-primary))]">管理标签</h3>
              <button
                type="button"
                onClick={() => { setManageTagsOpen(false); setEditingTagId(null); }}
                class="p-1.5 rounded-lg text-[rgb(var(--color-text-secondary))] hover:bg-[rgb(var(--color-bg-tertiary))]"
                aria-label="关闭"
              >
                <FiX class="w-5 h-5" />
              </button>
            </div>
            <p class="text-xs text-[rgb(var(--color-text-tertiary))] mb-2">左侧为标签名称；未分类为系统默认，不可修改或删除。</p>
            <Show when={tagsResource.loading} fallback={null}>
              <p class="text-sm text-[rgb(var(--color-text-tertiary))] py-2">加载中…</p>
            </Show>
            <Show when={!tagsResource.loading && tags().length === 0}>
              <p class="text-sm text-[rgb(var(--color-text-tertiary))] py-2">暂无标签</p>
            </Show>
            <ul class="overflow-y-auto space-y-1 min-h-0">
              <For each={tags()}>
                {(tag) => (
                  <li class="flex items-center justify-between py-2 px-2 rounded-lg bg-[rgb(var(--color-bg-tertiary))] text-sm gap-2">
                    <span class="flex-1 min-w-0 truncate text-[rgb(var(--color-text-primary))]">{tag.name}</span>
                    <Show when={!tag.isDefault}>
                      <div class="flex items-center gap-1 shrink-0">
                        <Show
                          when={editingTagId() !== tag.id}
                          fallback={
                            <input
                              type="text"
                              value={editingTagName()}
                              onInput={(e) => setEditingTagName(e.currentTarget.value)}
                              onBlur={() => handleRenameTag(tag, editingTagName())}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.currentTarget.blur();
                                } else if (e.key === 'Escape') {
                                  setEditingTagId(null);
                                }
                              }}
                              class="flex-1 min-w-0 max-w-[120px] px-2 py-1 rounded border border-[rgb(var(--color-border))] bg-[rgb(var(--color-bg-primary))] text-sm focus:outline-none focus:ring-2 focus:ring-[rgb(var(--color-focus))]"
                              ref={(el) => el?.focus()}
                            />
                          }
                        >
                          <button
                            type="button"
                            onClick={() => { setEditingTagId(tag.id); setEditingTagName(tag.name); }}
                            class="p-1.5 rounded-lg text-[rgb(var(--color-text-secondary))] hover:bg-white/60 hover:text-[rgb(var(--color-text-primary))]"
                            title="修改名称"
                          >
                            <FiEdit2 class="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteTag(tag)}
                            class="p-1.5 rounded-lg text-[rgb(var(--color-text-secondary))] hover:bg-white/60 hover:text-red-600"
                            title="删除"
                          >
                            <FiTrash2 class="w-4 h-4" />
                          </button>
                        </Show>
                      </div>
                    </Show>
                  </li>
                )}
              </For>
            </ul>
          </div>
        </div>
      </Show>
    </div>
  );
};

export default AdminDocumentsSection;
