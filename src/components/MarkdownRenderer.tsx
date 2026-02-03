import type { Component } from 'solid-js';
import { createMemo } from 'solid-js';

interface MarkdownRendererProps {
  content: string;
}

// 简单的 Markdown 渲染器（基础实现）
// 如果需要更完整的支持，可以集成 marked 或 markdown-it
const MarkdownRenderer: Component<MarkdownRendererProps> = (props) => {
  const renderMarkdown = createMemo(() => {
    let html = props.content;

    // 转义 HTML
    html = html
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

    // 代码块
    html = html.replace(/```([\s\S]*?)```/g, (match, code) => {
      return `<pre class="bg-[rgb(var(--color-bg-tertiary))] p-4 rounded-[var(--radius-md)] overflow-x-auto my-2"><code>${code.trim()}</code></pre>`;
    });

    // 行内代码
    html = html.replace(/`([^`]+)`/g, '<code class="bg-[rgb(var(--color-bg-tertiary))] px-1.5 py-0.5 rounded-[var(--radius-sm)] text-sm">$1</code>');

    // 粗体
    html = html.replace(/\*\*(.+?)\*\*/g, '<strong class="font-semibold">$1</strong>');
    html = html.replace(/__(.+?)__/g, '<strong class="font-semibold">$1</strong>');

    // 斜体
    html = html.replace(/\*(.+?)\*/g, '<em class="italic">$1</em>');
    html = html.replace(/_(.+?)_/g, '<em class="italic">$1</em>');

    // 链接
    html = html.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" class="text-[rgb(var(--color-primary))] hover:underline" target="_blank" rel="noopener noreferrer">$1</a>');

    // 标题
    html = html.replace(/^### (.+)$/gm, '<h3 class="text-lg font-semibold mt-4 mb-2">$1</h3>');
    html = html.replace(/^## (.+)$/gm, '<h2 class="text-xl font-semibold mt-4 mb-2">$1</h2>');
    html = html.replace(/^# (.+)$/gm, '<h1 class="text-2xl font-semibold mt-4 mb-2">$1</h1>');

    // 列表
    html = html.replace(/^\* (.+)$/gm, '<li class="ml-4">$1</li>');
    html = html.replace(/^- (.+)$/gm, '<li class="ml-4">$1</li>');
    html = html.replace(/(<li.*<\/li>)/s, '<ul class="list-disc my-2">$1</ul>');

    // 有序列表
    html = html.replace(/^\d+\. (.+)$/gm, '<li class="ml-4">$1</li>');
    html = html.replace(/(<li class="ml-4">.*<\/li>)/s, '<ol class="list-decimal my-2">$1</ol>');

    // 换行
    html = html.replace(/\n/g, '<br>');

    return html;
  });

  return (
    <div
      class="prose prose-sm max-w-none"
      innerHTML={renderMarkdown()}
    />
  );
};

export default MarkdownRenderer;

