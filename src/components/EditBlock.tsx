import type { Component } from 'solid-js';
import { createSignal, createMemo, Show } from 'solid-js';
import MarkdownRenderer from './MarkdownRenderer';

interface EditBlockProps {
  context: string;        // 修改前内容
  result: string;         // 修改后内容
  description: string;    // 修改说明
  onAccept?: () => void;  // 接受回调（可选）
  onReject?: () => void;  // 拒绝回调（可选）
}

/**
 * 编辑块组件
 * 用于显示编辑前后的内容对比，并提供接受/拒绝功能
 */
const EditBlock: Component<EditBlockProps> = (props) => {
  // 使用 createSignal 管理用户决策状态
  const [userDecision, setUserDecision] = createSignal<'pending' | 'accepted' | 'rejected'>('pending');

  // 使用 createMemo 计算派生状态
  const showContext = createMemo(() => 
    userDecision() === 'pending' || userDecision() === 'rejected'
  );

  const showResult = createMemo(() => 
    userDecision() === 'pending' || userDecision() === 'accepted'
  );

  // 计算是否有内容需要显示
  const hasContext = createMemo(() => props.context.trim().length > 0);
  const hasResult = createMemo(() => props.result.trim().length > 0);
  const hasDescription = createMemo(() => props.description.trim().length > 0);

  const handleAccept = () => {
    setUserDecision('accepted');
    props.onAccept?.();
  };

  const handleReject = () => {
    setUserDecision('rejected');
    props.onReject?.();
  };

  return (
    <div 
      class="my-3 p-3 sm:p-4 bg-white/60 backdrop-blur-sm border border-white/30 rounded-xl"
      role="region"
      aria-label="编辑内容块"
    >
      {/* 操作按钮区域 - 仅在 pending 状态显示 */}
      <Show when={userDecision() === 'pending'}>
        <div class="flex justify-end gap-2 mb-3">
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
                   bg-gray-500 hover:bg-gray-600 text-white
                   transition-all duration-150 ease
                   active:scale-[0.98]
                   focus:outline-none focus:ring-2 focus:ring-gray-400 focus:ring-offset-2"
            aria-label="拒绝修改"
            aria-pressed="false"
          >
            拒绝修改
          </button>
        </div>
      </Show>

      {/* 状态提示 - 已接受或已拒绝 */}
      <Show when={userDecision() !== 'pending'}>
        <div class="flex justify-end mb-3" role="status" aria-live="polite">
          <span class="text-xs text-[rgb(var(--color-text-tertiary))] italic">
            {userDecision() === 'accepted' ? '已接受' : '已拒绝'}
          </span>
        </div>
      </Show>

      {/* 内容区域 */}
      <div class="space-y-3">
        {/* 修改前内容 - 浅灰色背景 */}
        <Show when={showContext() && hasContext()}>
          <div 
            class="p-2 sm:p-3 bg-gray-100 border border-gray-200 rounded-lg"
            role="region"
            aria-label="修改前的内容"
          >
            <div class="text-xs text-[rgb(var(--color-text-tertiary))] mb-1.5 font-medium">
              修改前
            </div>
            <div class="text-sm text-[rgb(var(--color-text-primary))] whitespace-pre-wrap wrap-break-word">
              {props.context}
            </div>
          </div>
        </Show>

        {/* 修改后内容 - 浅绿色背景 */}
        <Show when={showResult() && hasResult()}>
          <div 
            class="p-2 sm:p-3 bg-[#f0fdf4] border border-green-200 rounded-lg"
            role="region"
            aria-label="修改后的内容"
          >
            <div class="text-xs text-green-700 mb-1.5 font-medium">
              修改后
            </div>
            <div class="text-sm text-[rgb(var(--color-text-primary))] whitespace-pre-wrap wrap-break-word">
              {props.result}
            </div>
          </div>
        </Show>

        {/* 修改说明 - 使用 Markdown 渲染 */}
        <Show when={hasDescription()}>
          <div 
            class="p-2 sm:p-3 text-sm"
            role="region"
            aria-label="修改说明"
          >
            <div class="text-xs text-[rgb(var(--color-text-tertiary))] mb-1.5 font-medium">
              修改说明
            </div>
            <MarkdownRenderer content={props.description} />
          </div>
        </Show>
      </div>
    </div>
  );
};

export default EditBlock;

