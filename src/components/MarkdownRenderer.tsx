import type { Component } from 'solid-js';
import { createMemo, createSignal, For, Show } from 'solid-js';

interface MarkdownRendererProps {
  content: string;
}

interface ContentSegment {
  type: 'normal' | 'reasoning';
  content: string;
  index?: number;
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

// 解析内容，提取深度思考块
const parseContent = (content: string): ContentSegment[] => {
  const segments: ContentSegment[] = [];
  // 匹配完整的 <think>...</think> 块
  const regex = /<think>([\s\S]*?)<\/think>/g;
  let lastIndex = 0;
  let match;
  let reasoningIndex = 0;

  while ((match = regex.exec(content)) !== null) {
    // 添加普通内容段（在深度思考块之前）
    if (match.index > lastIndex) {
      const normalContent = content.slice(lastIndex, match.index);
      if (normalContent.trim()) {
        segments.push({
          type: 'normal',
          content: normalContent,
        });
      }
    }

    // 添加深度思考段（已完成）
    const reasoningContent = match[1].trim();
    if (reasoningContent) {
      segments.push({
        type: 'reasoning',
        content: reasoningContent,
        index: reasoningIndex++,
      });
    }

    lastIndex = regex.lastIndex;
  }

  // 检查是否有未闭合的 <think> 标签（流式输出中）
  const remainingContent = content.slice(lastIndex);
  const unclosedThinkMatch = remainingContent.match(/^<think>([\s\S]*)$/);
  
  if (unclosedThinkMatch) {
    // 存在未闭合的深度思考块（正在流式输出中）
    const thinkContent = unclosedThinkMatch[1].trim();
    segments.push({
      type: 'reasoning',
      content: thinkContent || '思考中...',
      index: reasoningIndex++,
    });
  } else if (remainingContent.trim()) {
    // 添加剩余普通内容
    segments.push({
      type: 'normal',
      content: remainingContent,
    });
  }

  // 如果没有找到任何内容段，返回整个内容作为普通内容
  if (segments.length === 0) {
    segments.push({
      type: 'normal',
      content,
    });
  }

  return segments;
};

// 深度思考块组件
interface ReasoningBlockProps {
  content: string;
  index: number;
}

const ReasoningBlock: Component<ReasoningBlockProps> = (props) => {
  const [isExpanded, setIsExpanded] = createSignal(false);

  const renderedContent = createMemo(() => renderMarkdownToHtml(props.content));
  const buttonText = createMemo(() => (isExpanded() ? '收起' : '展开'));
  const iconClass = createMemo(() => 
    `w-3 h-3 transition-transform ${isExpanded() ? 'rotate-90' : ''}`
  );

  return (
    <div class="my-2 border-l-2 border-[rgb(var(--color-bg-tertiary))] pl-3">
      <button
        onClick={() => setIsExpanded(!isExpanded())}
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
      <Show when={isExpanded()}>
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
  // 解析内容为段
  const segments = createMemo(() => parseContent(props.content));

  return (
    <div class="prose prose-sm max-w-full wrap-break-words">
      <For each={segments()}>
        {(segment) => (
          <Show
            when={segment.type === 'normal'}
            fallback={
              <ReasoningBlock content={segment.content} index={segment.index ?? 0} />
            }
          >
            <div innerHTML={renderMarkdownToHtml(segment.content)} />
          </Show>
        )}
      </For>
    </div>
  );
};

export default MarkdownRenderer;

