import type { Component } from 'solid-js';
import { createSignal, createMemo, Show } from 'solid-js';
import MarkdownRenderer from './MarkdownRenderer';
import {
  editBlockDecisions,
  setEditBlockDecision,
  type EditBlockDecision,
} from '../stores/editBlockStore';

interface EditBlockProps {
  /** 稳定 ID，传入时状态存 store，避免父级重挂载导致接受/拒绝状态丢失 */
  blockId?: string;
  context: string;        // 修改前内容
  result: string;         // 修改后内容
  description: string;    // 修改说明
  onAccept?: () => void;  // 接受回调（可选）
  onReject?: () => void;  // 拒绝回调（可选）
  /** 分享页只读：使用 initialDecision，保留红/绿背景，隐藏「修改前/修改后」文字与按钮 */
  readonly?: boolean;
  initialDecision?: EditBlockDecision;
  onDecisionChange?: (decision: EditBlockDecision) => void;
}

/**
 * 编辑块组件
 * 用于显示编辑前后的内容对比，并提供接受/拒绝功能
 */
const EditBlock: Component<EditBlockProps> = (props) => {
  const [localDecision, setLocalDecision] = createSignal<EditBlockDecision>('pending');

  // 只读（分享页）时用 initialDecision；否则有 blockId 从 store 读，无则用本地 state
  const userDecision = createMemo(() => {
    if (props.readonly && props.initialDecision != null) return props.initialDecision;
    if (props.blockId != null) return editBlockDecisions()[props.blockId] ?? props.initialDecision ?? 'pending';
    return localDecision();
  });

  const setDecision = (value: EditBlockDecision) => {
    props.onDecisionChange?.(value);
    if (props.blockId != null) {
      setEditBlockDecision(props.blockId, value);
    } else {
      setLocalDecision(value);
    }
  };

  /** 分享页只读且为 pending 时只展示修改后，不展示修改前 */
  const displayDecision = createMemo(() =>
    props.readonly && props.initialDecision === 'pending' ? 'accepted' : userDecision()
  );

  const showContext = createMemo(() =>
    displayDecision() === 'pending' || displayDecision() === 'rejected'
  );

  const showResult = createMemo(() =>
    displayDecision() === 'pending' || displayDecision() === 'accepted'
  );

  const hasContext = createMemo(() => props.context.trim().length > 0);
  const hasResult = createMemo(() => props.result.trim().length > 0);
  const hasDescription = createMemo(() => props.description.trim().length > 0);

  const handleAccept = () => {
    setDecision('accepted');
    props.onAccept?.();
  };

  const handleReject = () => {
    setDecision('rejected');
    props.onReject?.();
  };

  /** 嵌入 EditBlock 时传此类名，避免 prose 背景盖住父级灰/绿背景 */
  const inlineWrapperClass = '!bg-transparent';

  return (
    <div 
      class="my-3 p-3 sm:p-4 bg-white/60 backdrop-blur-sm border border-white/30 rounded-xl"
      role="region"
      aria-label="编辑内容块"
    >
      {/* 内容区域：修改前与修改后连在一起、无圆角；按钮在修改后与修改说明之间；修改说明单独一段 */}
      <div class="space-y-3">
        <div class="flex flex-col">
          {/* 修改前内容 - 浅暗红色背景；纯新增时 context 为空也保留一行红色块 */}
          <Show when={showContext()}>
            <div
              class="p-2 sm:p-3 bg-red-50 border border-red-200 rounded-none"
              role="region"
              aria-label="修改前的内容"
            >
              <Show when={!props.readonly}>
                <div class="text-xs text-red-700 mb-1.5 font-medium">修改前</div>
              </Show>
              <Show when={hasContext()} fallback={<div class="min-h-[1.5rem]" />}>
                <div class="text-sm text-[rgb(var(--color-text-primary))] wrap-break-word">
                  <MarkdownRenderer content={props.context} wrapperClass={inlineWrapperClass} />
                </div>
              </Show>
            </div>
          </Show>
          {/* 修改后内容 - 浅绿色背景；纯删除时 result 为空也保留一行绿色块 */}
          <Show when={showResult()}>
            <div
              class="p-2 sm:p-3 bg-[#f0fdf4] border border-green-200 rounded-none"
              classList={{ 'border-t-0': showContext() }}
              role="region"
              aria-label="修改后的内容"
            >
              <Show when={!props.readonly}>
                <div class="text-xs text-green-700 mb-1.5 font-medium">修改后</div>
              </Show>
              <Show when={hasResult()} fallback={<div class="min-h-[1.5rem]" />}>
                <div class="text-sm text-[rgb(var(--color-text-primary))] wrap-break-word">
                  <MarkdownRenderer content={props.result} wrapperClass={inlineWrapperClass} />
                </div>
              </Show>
            </div>
          </Show>
        </div>

        {/* 操作按钮 / 状态 - 仅非只读时显示 */}
        <Show when={!props.readonly && userDecision() === 'pending'}>
          <div class="flex justify-end gap-2">
            <button
              type="button"
              onClick={handleAccept}
              class="px-3 py-1.5 text-sm rounded-lg
                     bg-green-500 hover:bg-green-600 text-white
                     transition-all duration-150 ease
                     active:scale-[0.98]
                     focus:outline-none focus:ring-2 focus:ring-green-400 focus:ring-offset-2"
              aria-label="接受修改"
              aria-pressed="false"
            >
              接受修改
            </button>
            <button
              type="button"
              onClick={handleReject}
              class="px-3 py-1.5 text-sm rounded-lg
                     bg-red-50 hover:bg-red-100 border border-red-200 text-red-800
                     transition-all duration-150 ease
                     active:scale-[0.98]
                     focus:outline-none focus:ring-2 focus:ring-red-300 focus:ring-offset-2"
              aria-label="拒绝修改"
              aria-pressed="false"
            >
              拒绝修改
            </button>
          </div>
        </Show>
        <Show when={!props.readonly && userDecision() !== 'pending'}>
          <div class="flex justify-end" role="status" aria-live="polite">
            <span class="text-xs text-[rgb(var(--color-text-tertiary))] italic">
              {userDecision() === 'accepted' ? '已接受' : '已拒绝'}
            </span>
          </div>
        </Show>

        {/* 修改说明 - 灰色样式包裹；分享页只读时不显示 */}
        <Show when={hasDescription() && !props.readonly}>
          <div 
            class="p-2 sm:p-3 bg-gray-100 border border-gray-200 rounded-lg text-sm"
            role="region"
            aria-label="修改说明"
          >
            <div class="text-xs text-[rgb(var(--color-text-tertiary))] mb-1.5 font-medium">
              修改说明
            </div>
            <MarkdownRenderer content={props.description} wrapperClass={inlineWrapperClass} />
          </div>
        </Show>
      </div>
    </div>
  );
};

export default EditBlock;

