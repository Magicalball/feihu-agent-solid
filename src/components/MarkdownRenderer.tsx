import type { Component } from 'solid-js';
import { createMemo, createSignal, Show, For } from 'solid-js';
import { extractEditBlocks, hasIncompleteEditTag } from '../utils/editParser';
import EditBlock from './EditBlock';

interface MarkdownRendererProps {
  content: string;              // 正式内容
  reasoningContent?: string;     // 深度思考内容
}

// 转义 HTML 特殊字符
const escapeHtml = (text: string): string => {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
};

// 渲染 Markdown 为 HTML（不包含深度思考标签处理）
const renderMarkdownToHtml = (content: string): string => {
  // 使用占位符保护已处理的内容
  const placeholders: string[] = [];
  
  const savePlaceholder = (html: string): string => {
    const index = placeholders.length;
    placeholders.push(html);
    return `\x00PH${index}\x00`;
  };
  
  const restorePlaceholders = (text: string): string => {
    return text.replace(/\x00PH(\d+)\x00/g, (_, index) => placeholders[parseInt(index)]);
  };

  let html = content;

  // 1. 代码块（最高优先级，内部不处理其他格式）
  html = html.replace(/```([\s\S]*?)```/g, (_, code) => {
    const escaped = escapeHtml(code.trim());
    return savePlaceholder(
      `<pre class="bg-[rgb(var(--color-bg-tertiary))] p-4 rounded-md overflow-x-auto my-2 max-w-full"><code>${escaped}</code></pre>`
    );
  });

  // 2. 行内代码（内部不处理其他格式）
  html = html.replace(/`([^`\n]+)`/g, (_, code) => {
    const escaped = escapeHtml(code);
    return savePlaceholder(
      `<code class="bg-[rgb(var(--color-bg-tertiary))] px-1.5 py-0.5 rounded-sm text-sm">${escaped}</code>`
    );
  });

  // 3. 转义剩余的 HTML 特殊字符
  html = escapeHtml(html);

  // 4. 粗体（在转义后处理，使用转义后的符号）
  html = html.replace(/\*\*(.+?)\*\*/g, '<strong class="font-semibold">$1</strong>');
  html = html.replace(/__(.+?)__/g, '<strong class="font-semibold">$1</strong>');

  // 5. 斜体
  html = html.replace(/(?<!\*)\*(?!\*)(.+?)(?<!\*)\*(?!\*)/g, '<em class="italic">$1</em>');
  html = html.replace(/(?<!_)_(?!_)(.+?)(?<!_)_(?!_)/g, '<em class="italic">$1</em>');

  // 6. 链接（转义后的 URL 需要还原）
  html = html.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, text, url) => {
    return `<a href="${url}" class="text-[rgb(var(--color-primary))] hover:underline" target="_blank" rel="noopener noreferrer">${text}</a>`;
  });

  // 7. 标题（从小到大处理，避免 ## 被 # 匹配）
  html = html.replace(/^#### (.+)$/gm, '<h4 class="text-base font-semibold mt-3 mb-1.5">$1</h4>');
  html = html.replace(/^### (.+)$/gm, '<h3 class="text-lg font-semibold mt-4 mb-2">$1</h3>');
  html = html.replace(/^## (.+)$/gm, '<h2 class="text-xl font-semibold mt-4 mb-2">$1</h2>');
  html = html.replace(/^# (.+)$/gm, '<h1 class="text-2xl font-semibold mt-4 mb-2">$1</h1>');

  // 8. 无序列表（连续的列表项包裹在一个 ul 中）
  html = html.replace(/(?:^[-*] .+$\n?)+/gm, (match) => {
    const items = match.trim().split('\n')
      .filter(line => /^[-*] /.test(line))
      .map(line => `<li class="ml-4">${line.replace(/^[-*] /, '')}</li>`)
      .join('');
    return `<ul class="list-disc my-2">${items}</ul>`;
  });

  // 9. 有序列表（连续的列表项包裹在一个 ol 中）
  html = html.replace(/(?:^\d+\. .+$\n?)+/gm, (match) => {
    const items = match.trim().split('\n')
      .filter(line => /^\d+\. /.test(line))
      .map(line => `<li class="ml-4">${line.replace(/^\d+\. /, '')}</li>`)
      .join('');
    return `<ol class="list-decimal my-2">${items}</ol>`;
  });

  // 10. 恢复占位符
  html = restorePlaceholders(html);

  // 11. 换行（保留段落结构）
  html = html.replace(/\n/g, '<br>');

  return html;
};


// 深度思考块组件
interface ReasoningBlockProps {
  content: string;
  isExpanded: boolean;      // 受控：展开状态
  onToggle: () => void;     // 切换函数
}

const ReasoningBlock: Component<ReasoningBlockProps> = (props) => {

  const renderedContent = createMemo(() => renderMarkdownToHtml(props.content));
  const buttonText = createMemo(() => (props.isExpanded ? '收起' : '展开'));
  const iconClass = createMemo(() => 
    `w-3 h-3 transition-transform ${props.isExpanded ? 'rotate-90' : ''}`
  );

  return (
    <div class="my-2 border-l-2 border-[rgb(var(--color-bg-tertiary))] pl-3">
      <button
        onClick={props.onToggle}
        class="flex items-center gap-1.5 text-xs text-[rgb(var(--color-text-tertiary))] hover:text-[rgb(var(--color-text-secondary))] transition-colors"
        type="button"
      >
        <svg
          class={iconClass()}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            stroke-linecap="round"
            stroke-linejoin="round"
            stroke-width="2"
            d="M9 5l7 7-7 7"
          />
        </svg>
        <span>{buttonText()} 深度思考</span>
      </button>
      <Show when={props.isExpanded}>
        <div
          class="mt-2 text-xs text-[rgb(var(--color-text-tertiary))] prose prose-sm max-w-none"
          innerHTML={renderedContent()}
        />
      </Show>
    </div>
  );
};

// Markdown 渲染器
const MarkdownRenderer: Component<MarkdownRendererProps> = (props) => {
  const [isReasoningExpanded, setIsReasoningExpanded] = createSignal(false);

  const hasReasoning = createMemo(() => {
    return !!(props.reasoningContent && props.reasoningContent.trim());
  });

  // 提取 edit 块（在渲染之前）
  const editParseResult = createMemo(() => {
    return extractEditBlocks(props.content);
  });

  // 检测流式状态
  const isEditStreaming = createMemo(() => {
    return hasIncompleteEditTag(props.content);
  });

  // 将内容分割为片段（HTML 和 edit 块）
  const contentSegments = createMemo(() => {
    const { processedContent, editBlocks } = editParseResult();
    const segments: Array<{ type: 'html' | 'edit'; content?: string; blockIndex?: number }> = [];
    
    if (editBlocks.length === 0) {
      // 没有 edit 块，直接返回整个内容（如果内容不为空）
      if (processedContent.trim()) {
        return [{ type: 'html' as const, content: processedContent }];
      }
      return [];
    }
    
    // 按占位符分割内容
    const parts = processedContent.split(/(\x00EDIT\d+\x00)/);
    
    parts.forEach((part) => {
      const match = part.match(/\x00EDIT(\d+)\x00/);
      if (match) {
        // 这是 edit 块占位符
        const blockIndex = parseInt(match[1]);
        // 验证 blockIndex 是否有效
        if (blockIndex >= 0 && blockIndex < editBlocks.length) {
          segments.push({ type: 'edit', blockIndex });
        }
      } else if (part.trim()) {
        // 这是普通内容
        segments.push({ type: 'html', content: part });
      }
    });
    
    return segments;
  });

  // 渲染 HTML 片段
  const renderHtmlSegment = (content: string) => {
    const html = renderMarkdownToHtml(content);
    return <div innerHTML={html} />;
  };

  return (
    <div class="prose prose-sm max-w-full wrap-break-words">
      {/* 渲染深度思考块（如果存在）- 放在最上方 */}
      <Show when={hasReasoning()}>
        <ReasoningBlock 
          content={props.reasoningContent!}
          isExpanded={isReasoningExpanded()}
          onToggle={() => setIsReasoningExpanded(!isReasoningExpanded())}
        />
      </Show>
      
      {/* 流式状态提示：修改中... → 结束后显示 已生成 */}
      <Show when={isEditStreaming()}>
        <div 
          class="text-sm text-[rgb(var(--color-text-tertiary))] py-2 italic"
          role="status"
          aria-live="polite"
          aria-label="正在接收编辑内容"
        >
          修改中...
        </div>
      </Show>
      <Show when={!isEditStreaming() && editParseResult().editBlocks.length > 0}>
        <div 
          class="text-sm text-[rgb(var(--color-text-tertiary))] py-2"
          role="status"
          aria-label="编辑内容已生成"
        >
          已生成
        </div>
      </Show>
      
      {/* 渲染内容片段 */}
      <For each={contentSegments()}>
        {(segment) => (
          <Show
            when={segment.type === 'edit' && segment.blockIndex !== undefined}
            fallback={
              segment.content ? renderHtmlSegment(segment.content) : null
            }
          >
            {(() => {
              const block = editParseResult().editBlocks[segment.blockIndex!];
              return (
                <EditBlock
                  context={block.context}
                  result={block.result}
                  description={block.description}
                />
              );
            })()}
          </Show>
        )}
      </For>
    </div>
  );
};

export default MarkdownRenderer;

