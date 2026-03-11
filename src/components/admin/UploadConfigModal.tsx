import type { Component } from 'solid-js';
import { createMemo, createSignal, For, Show } from 'solid-js';
import { FiX } from 'solid-icons/fi';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from '../ui/Select';
import type { TagItem } from '../../types/knowledgeTag';

interface UploadConfigModalProps {
  open: boolean;
  /** 当前选中的上传目标标签 id，null 表示使用默认标签 */
  selectedTagId: number | null;
  /** 标签列表（reactive prop，来自 GET /api/knowledge/tags） */
  tags: TagItem[];
  onUploadTagIdChange: (tagId: number | null) => void;
  onAddNewTag: (name: string) => Promise<void>;
  onClose: () => void;
}

const UploadConfigModal: Component<UploadConfigModalProps> = (props) => {
  const [newTagDraft, setNewTagDraft] = createSignal('');
  const [adding, setAdding] = createSignal(false);

  const defaultTagId = createMemo(() => props.tags.find((t) => t.isDefault)?.id ?? null);

  /** 实际选中的 tagId：外部传入为 null 时回退到默认标签 */
  const effectiveTagId = createMemo(() => props.selectedTagId ?? defaultTagId());

  const selectValue = createMemo(() =>
    effectiveTagId() != null ? String(effectiveTagId()) : ''
  );

  const selectLabel = createMemo(() =>
    props.tags.find((t) => t.id === effectiveTagId())?.name ?? '选择标签'
  );

  const handleSelectChange = (value: string) => {
    props.onUploadTagIdChange(value === '' ? null : Number(value));
  };

  const handleClose = () => {
    setNewTagDraft('');
    props.onClose();
  };

  const handleAddNewTag = async () => {
    const trimmed = newTagDraft().trim();
    if (!trimmed) return;
    setAdding(true);
    try {
      await props.onAddNewTag(trimmed);
      setNewTagDraft('');
    } finally {
      setAdding(false);
    }
  };

  return (
    <div
      class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/20 backdrop-blur-sm animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="upload-config-title"
    >
      <div
        class="w-full max-w-lg rounded-2xl bg-[rgb(var(--color-bg-primary))] border border-[rgb(var(--color-border))] shadow-xl animate-fade-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div class="p-5 md:p-6">
          <div class="flex items-center justify-between gap-3 mb-4">
            <h2 id="upload-config-title" class="text-lg font-bold text-[rgb(var(--color-text-primary))]">
              上传配置
            </h2>
            <button
              type="button"
              onClick={(e) => { handleClose(); e.currentTarget.blur(); }}
              class="w-8 h-8 rounded-lg flex items-center justify-center text-[rgb(var(--color-text-secondary))] hover:bg-[rgb(var(--color-bg-tertiary))] focus:outline-none focus:ring-2 focus:ring-[rgb(var(--color-focus))]"
              aria-label="关闭"
            >
              <FiX class="w-5 h-5" />
            </button>
          </div>
          <div class="mb-4">
            <label for="upload-source-select" class="block text-sm font-medium text-[rgb(var(--color-text-primary))] mb-1.5">
              选择标签
            </label>
            <Show when={props.tags.length > 0} fallback={<p class="text-sm text-[rgb(var(--color-text-tertiary))]">加载标签中…</p>}>
              <Select value={selectValue()} onValueChange={handleSelectChange}>
                <SelectTrigger id="upload-source-select" class="w-full">
                  <span class="block truncate text-left">{selectLabel()}</span>
                </SelectTrigger>
                <SelectContent>
                  <For each={props.tags}>
                    {(tag) => <SelectItem value={String(tag.id)}>{tag.name}</SelectItem>}
                  </For>
                </SelectContent>
              </Select>
            </Show>
          </div>
          <div class="flex gap-2">
            <input
              type="text"
              value={newTagDraft()}
              onInput={(e) => setNewTagDraft(e.currentTarget.value)}
              placeholder="新建标签名称"
              maxLength={255}
              class="flex-1 min-w-0 px-3 py-2 rounded-lg border border-[rgb(var(--color-border))] bg-[rgb(var(--color-bg-primary))] text-sm text-[rgb(var(--color-text-primary))] placeholder:text-[rgb(var(--color-text-tertiary))] focus:outline-none focus:ring-2 focus:ring-[rgb(var(--color-focus))]"
            />
            <button
              type="button"
              onClick={(e) => { handleAddNewTag(); e.currentTarget.blur(); }}
              disabled={!newTagDraft().trim() || adding()}
              class="shrink-0 px-4 py-2 rounded-lg border border-[rgb(var(--color-border))] text-sm font-medium text-[rgb(var(--color-text-primary))] hover:bg-[rgb(var(--color-bg-tertiary))] disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-[rgb(var(--color-focus))]"
            >
              {adding() ? '创建中…' : '新建标签'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default UploadConfigModal;
