import type { Component } from 'solid-js';
import { createMemo, createSignal, Show, For } from 'solid-js';
import { AI_CONTENT_DISCLAIMER } from '../constants/copy';
import {
  extractEditBlocks,
  hasIncompleteEditTag,
  hasTableBlockWithPlaceholder,
  splitTableBlockWithPlaceholder,
  EDIT_PLACEHOLDER_PATTERN,
  type EditBlockData,
} from '../utils/editParser';
import EditBlock from './EditBlock';

import type { EditBlockDecision } from '../types/message';
import {
  SHARE_EDIT_AFTER,
  SHARE_EDIT_BEFORE,
  END_SHARE_EDIT,
} from '../utils/shareContentResolver';

interface MarkdownRendererProps {
  content: string;              // 正式内容
  reasoningContent?: string;     // 深度思考内容
  /** 消息 ID，传入时可为内部 EditBlock 提供稳定 blockId，避免重挂载导致接受/拒绝状态丢失 */
  messageId?: string;
  /** 根节点追加的 class，用于嵌入时保留父级背景（如 EditBlock 内传 bg-transparent） */
  wrapperClass?: string;
  /** 分享快照中的编辑块决策，传入时以只读方式渲染 EditBlock（保留红/绿背景，隐藏「修改前/修改后」文字与按钮） */
  initialEditDecisions?: EditBlockDecision[];
  /** 为 'resolved' 时 content 为带 SHARE_EDIT_* 标记的串，仅做分段整体渲染并保留红/绿背景（分享页用） */
  contentKind?: 'raw' | 'resolved';
  /** 是否只读（分享页） */
  readonly?: boolean;
  /** 非只读场景：编辑块决策变更回调（用于持久化） */
  onEditDecisionChange?: (blockIndex: number, decision: EditBlockDecision) => void;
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

  // 3. 引用块（允许前有空格，至少两行连续的 > 行渲染为 blockquote；块内支持粗体/斜体/链接）
  html = html.replace(/(?:^\s*>.*(?:\r?\n|$)){2,}/gm, (match) => {
    const rawLines = match.replace(/\r?\n$/, '').split(/\r?\n/);
    const lines = rawLines
      .map((line) => line.replace(/^\s*>\s?/, ''))
      .map((line) => line.trimEnd());

    const hasContent = lines.some((l) => l.trim().length > 0);
    if (!hasContent) return match;

    let inner = lines.map((line) => (line.trim() ? line : '')).join('\n');
    inner = escapeHtml(inner);
    inner = inner.replace(/\*\*(.+?)\*\*/g, '<strong class="font-semibold">$1</strong>');
    inner = inner.replace(/__(.+?)__/g, '<strong class="font-semibold">$1</strong>');
    inner = inner.replace(/(?<!\*)\*(?!\*)(.+?)(?<!\*)\*(?!\*)/g, '<em class="italic">$1</em>');
    inner = inner.replace(/(?<!_)_(?!_)(.+?)(?<!_)_(?!_)/g, '<em class="italic">$1</em>');
    inner = inner.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, text, url) =>
      `<a href="${url}" class="text-[rgb(var(--color-primary))] hover:underline" target="_blank" rel="noopener noreferrer">${text}</a>`
    );
    const innerHtml = inner.replace(/\n/g, '<br>').replace(/<br><br>/g, '<br>&nbsp;<br>');

    const quoteHtml =
      `<blockquote class="my-2 pl-3 border-l-2 border-[rgb(var(--color-bg-tertiary))] text-[rgb(var(--color-text-secondary))]">` +
        `<div class="text-sm leading-relaxed">${innerHtml}</div>` +
      `</blockquote>`;

    return savePlaceholder(quoteHtml);
  });

  // 4. 表格（在转义前处理，以便单元格内 <br> 等可保留为换行；识别标准 Markdown 表格块）
  html = html.replace(/((?:^\|.*\|\s*\n?)+)/gm, (block) => {
    const lines = block.trimEnd().split('\n').map((line) => line.trim());
    if (lines.length < 2) return block;

    const headerLine = lines[0];
    const alignLine = lines[1];

    const isTableRow = (line: string) => /^\|.*\|\s*$/.test(line);
    const isAlignLine = (line: string) => /^\|(?:\s*:?-{3,}:?\s*\|)+\s*$/.test(line);

    if (!isTableRow(headerLine) || !isAlignLine(alignLine)) return block;

    const dataLines = lines.slice(2).filter(isTableRow);
    if (dataLines.length === 0) return block;

    const splitRow = (line: string) =>
      line.trim().slice(1, -1).split('|').map((cell) => cell.trim());

    const headerCells = splitRow(headerLine);
    const alignCells = splitRow(alignLine);

    const getAlignClass = (index: number) => {
      const spec = (alignCells[index] ?? '').trim();
      const hasLeft = spec.startsWith(':');
      const hasRight = spec.endsWith(':');
      if (hasLeft && hasRight) return 'text-center';
      if (hasRight) return 'text-right';
      return 'text-left';
    };

    // 单元格安全输出：转义 HTML 但保留 <br> 以支持换行显示
    const safeCellText = (text: string) =>
      escapeHtml(text).replace(/&lt;br\s*\/?&gt;/gi, '<br>');

    const thead =
      `<thead><tr class="bg-[rgb(var(--color-bg-tertiary))]">` +
      headerCells
        .map(
          (cell, idx) =>
            `<th class="px-2 py-1 border border-[rgb(var(--color-border-subtle))] ${getAlignClass(idx)}">${safeCellText(cell)}</th>`
        )
        .join('') +
      `</tr></thead>`;

    const tbodyRows = dataLines
      .map((line) => {
        const cells = splitRow(line);
        const tds = headerCells
          .map(
            (_, idx) =>
              `<td class="px-2 py-1 border border-[rgb(var(--color-border-subtle))] ${getAlignClass(idx)} align-top">${safeCellText(cells[idx] ?? '')}</td>`
          )
          .join('');
        return `<tr>${tds}</tr>`;
      })
      .join('');

    const tableHtml =
      `<div class="overflow-x-auto my-2">` +
      `<table class="w-full text-xs sm:text-sm border-collapse border border-[rgb(var(--color-border-subtle))]">` +
      thead +
      `<tbody>${tbodyRows}</tbody>` +
      `</table>` +
      `</div>`;

    return savePlaceholder(tableHtml);
  });

  // 5. 保护 <br>/<br/> 为占位符，避免被下一步转义，以便表格内外都能正确换行
  html = html.replace(/<br\s*\/?>/gi, () => savePlaceholder('<br>'));

  // 6. 转义剩余的 HTML 特殊字符
  html = escapeHtml(html);

  // 7. 粗体（在转义后处理，使用转义后的符号）
  html = html.replace(/\*\*(.+?)\*\*/g, '<strong class="font-semibold">$1</strong>');
  html = html.replace(/__(.+?)__/g, '<strong class="font-semibold">$1</strong>');

  // 8. 斜体
  html = html.replace(/(?<!\*)\*(?!\*)(.+?)(?<!\*)\*(?!\*)/g, '<em class="italic">$1</em>');
  html = html.replace(/(?<!_)_(?!_)(.+?)(?<!_)_(?!_)/g, '<em class="italic">$1</em>');

  // 9. 链接（转义后的 URL 需要还原）
  html = html.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, text, url) => {
    return `<a href="${url}" class="text-[rgb(var(--color-primary))] hover:underline" target="_blank" rel="noopener noreferrer">${text}</a>`;
  });

  // 10. 标题（从小到大处理，避免 ## 被 # 匹配）
  html = html.replace(/^#### (.+)$/gm, '<h4 class="text-base font-semibold mt-3 mb-1.5">$1</h4>');
  html = html.replace(/^### (.+)$/gm, '<h3 class="text-lg font-semibold mt-4 mb-2">$1</h3>');
  html = html.replace(/^## (.+)$/gm, '<h2 class="text-xl font-semibold mt-4 mb-2">$1</h2>');
  html = html.replace(/^# (.+)$/gm, '<h1 class="text-2xl font-semibold mt-4 mb-2">$1</h1>');

  // 11. 无序列表（连续的列表项包裹在一个 ul 中）
  html = html.replace(/(?:^[-*] .+$\n?)+/gm, (match) => {
    const items = match
      .trim()
      .split('\n')
      .filter((line) => /^[-*] /.test(line))
      .map((line) => `<li class="ml-4">${line.replace(/^[-*] /, '')}</li>`)
      .join('');
    return `<ul class="list-disc my-2">${items}</ul>`;
  });

  // 12. 有序列表（连续的列表项包裹在一个 ol 中）
  html = html.replace(/(?:^\d+\. .+$\n?)+/gm, (match) => {
    const items = match
      .trim()
      .split('\n')
      .filter((line) => /^\d+\. /.test(line))
      .map((line) => `<li class="ml-4">${line.replace(/^\d+\. /, '')}</li>`)
      .join('');
    return `<ol class="list-decimal my-2">${items}</ol>`;
  });

  // 13. 恢复占位符（含代码块、表格、<br> 等）
  html = restorePlaceholders(html);

  // 14. 换行（保留段落结构）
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

// 表格内 edit：先识别表格结构，再在单元格内渲染 EditBlock（不破坏原有块级 edit 策略）
interface TableWithEditBlocksProps {
  tableBlock: string;
  editBlocks: EditBlockData[];
  initialEditDecisions?: EditBlockDecision[];
  readonly?: boolean;
  messageId?: string;
  onEditDecisionChange?: (blockIndex: number, decision: EditBlockDecision) => void;
}

const TableWithEditBlocks: Component<TableWithEditBlocksProps> = (props) => {
  const parsed = createMemo(() => {
    const lines = props.tableBlock.trimEnd().split('\n').map((l) => l.trim());
    if (lines.length < 2) return null;
    const headerLine = lines[0];
    const alignLine = lines[1];
    const isTableRow = (line: string) => /^\|.*\|\s*$/.test(line);
    const isAlignLine = (line: string) => /^\|(?:\s*:?-{3,}:?\s*\|)+\s*$/.test(line);
    if (!isTableRow(headerLine) || !isAlignLine(alignLine)) return null;
    const splitRow = (line: string) =>
      line.trim().slice(1, -1).split('|').map((c) => c.trim());
    const headerCells = splitRow(headerLine);
    const alignCells = splitRow(alignLine);
    const dataLines = lines.slice(2).filter(isTableRow);
    if (dataLines.length === 0) return null;
    const getAlignClass = (index: number) => {
      const spec = (alignCells[index] ?? '').trim();
      const hasLeft = spec.startsWith(':');
      const hasRight = spec.endsWith(':');
      if (hasLeft && hasRight) return 'text-center';
      if (hasRight) return 'text-right';
      return 'text-left';
    };
    return { headerCells, alignCells, dataLines, splitRow, getAlignClass };
  });

  if (parsed() === null) {
    return <div class="my-2" innerHTML={renderMarkdownToHtml(props.tableBlock)} />;
  }

  const { headerCells, dataLines, splitRow, getAlignClass } = parsed()!;
  const cellClass = (idx: number) =>
    `px-2 py-1 border border-[rgb(var(--color-border-subtle))] ${getAlignClass(idx)} align-top`;

  return (
    <div class="overflow-x-auto my-2">
      <table class="w-full text-xs sm:text-sm border-collapse border border-[rgb(var(--color-border-subtle))]">
        <thead>
          <tr class="bg-[rgb(var(--color-bg-tertiary))]">
            <For each={headerCells}>
              {(cell, idx) => (
                <th class={cellClass(idx())} innerHTML={renderMarkdownToHtml(cell)} />
              )}
            </For>
          </tr>
        </thead>
        <tbody>
          <For each={dataLines}>
            {(line) => {
              const cells = splitRow(line);
              return (
                <tr>
                  <For each={headerCells}>
                    {(_, idx) => {
                      const cell = cells[idx()] ?? '';
                      const placeholderMatch = cell.match(/^\s*\x00EDIT(\d+)\x00\s*$/);
                      if (placeholderMatch != null) {
                        const blockIndex = parseInt(placeholderMatch[1]);
                        const block =
                          blockIndex >= 0 && blockIndex < props.editBlocks.length
                            ? props.editBlocks[blockIndex]
                            : null;
                        return (
                          <td class={cellClass(idx())}>
                            {block ? (
                              <EditBlock
                                blockId={
                                  props.readonly || props.messageId == null
                                    ? undefined
                                    : `${props.messageId}-edit-${blockIndex}`
                                }
                                context={block.context}
                                result={block.result}
                                description={block.description}
                                readonly={props.readonly}
                                initialDecision={props.initialEditDecisions?.[blockIndex]}
                                onDecisionChange={(decision) =>
                                  props.onEditDecisionChange?.(blockIndex, decision)
                                }
                              />
                            ) : (
                              <span class="text-[rgb(var(--color-text-tertiary))]">—</span>
                            )}
                          </td>
                        );
                      }
                      return (
                        <td class={cellClass(idx())} innerHTML={renderMarkdownToHtml(cell)} />
                      );
                    }}
                  </For>
                </tr>
              );
            }}
          </For>
        </tbody>
      </table>
    </div>
  );
};

/** 解析带 SHARE_EDIT_* 标记的已解析内容为分段（分享页整体渲染用） */
const parseResolvedContentSegments = (
  content: string
): Array<{ type: 'markdown' | 'edit-before' | 'edit-after'; content: string }> => {
  const segments: Array<{ type: 'markdown' | 'edit-before' | 'edit-after'; content: string }> = [];
  const esc = (s: string) => s.replace(/\x00/g, '\\x00');
  const re = new RegExp(
    `(${esc(SHARE_EDIT_AFTER)}|${esc(SHARE_EDIT_BEFORE)})\\n?([\\s\\S]*?)${esc(END_SHARE_EDIT)}`,
    'g'
  );
  let lastEnd = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(content)) !== null) {
    if (m.index > lastEnd) {
      const raw = content.slice(lastEnd, m.index);
      if (raw.trim()) segments.push({ type: 'markdown', content: raw });
    }
    const isAfter = m[1] === SHARE_EDIT_AFTER;
    segments.push({ type: isAfter ? 'edit-after' : 'edit-before', content: m[2] ?? '' });
    lastEnd = re.lastIndex;
  }
  if (lastEnd < content.length) {
    const raw = content.slice(lastEnd);
    if (raw.trim()) segments.push({ type: 'markdown', content: raw });
  }
  return segments;
};

// Markdown 渲染器
const MarkdownRenderer: Component<MarkdownRendererProps> = (props) => {
  const [isReasoningExpanded, setIsReasoningExpanded] = createSignal(false);

  const hasReasoning = createMemo(() => {
    return !!(props.reasoningContent && props.reasoningContent.trim());
  });

  // 分享页：带颜色标记的已解析内容，分段整体渲染
  const resolvedSegments = createMemo(() => {
    if (props.contentKind !== 'resolved') return [];
    return parseResolvedContentSegments(props.content);
  });

  // 提取 edit 块（在渲染之前）
  const editParseResult = createMemo(() => {
    return extractEditBlocks(props.content);
  });

  // 检测流式状态
  const isEditStreaming = createMemo(() => {
    return hasIncompleteEditTag(props.content);
  });

  // 将内容分割为片段（HTML、edit 块、或「表格内 edit」）
  const contentSegments = createMemo(() => {
    const { processedContent, editBlocks } = editParseResult();
    const segments: Array<
      { type: 'html' | 'edit' | 'table-with-edit'; content?: string; tableBlock?: string; blockIndex?: number }
    > = [];

    if (editBlocks.length === 0) {
      if (processedContent.trim()) {
        return [{ type: 'html' as const, content: processedContent }];
      }
      return [];
    }

    // 策略：若存在「表格块内包含 edit 占位符」，先拆出该表格，再处理前后与表格后余下内容
    const tableSplit = hasTableBlockWithPlaceholder(processedContent)
      ? splitTableBlockWithPlaceholder(processedContent)
      : null;

    if (tableSplit) {
      if (tableSplit.before.trim()) {
        segments.push({ type: 'html', content: tableSplit.before });
      }
      segments.push({ type: 'table-with-edit', tableBlock: tableSplit.tableBlock });
      // 表格后的内容仍可能含占位符，按原有逻辑按占位符拆分为 html / edit
      const afterParts = tableSplit.after.split(/(\x00EDIT\d+\x00)/);
      afterParts.forEach((part) => {
        const match = part.match(/\x00EDIT(\d+)\x00/);
        if (match) {
          const blockIndex = parseInt(match[1]);
          if (blockIndex >= 0 && blockIndex < editBlocks.length) {
            segments.push({ type: 'edit', blockIndex });
          }
        } else if (part.trim()) {
          segments.push({ type: 'html', content: part });
        }
      });
      return segments;
    }

    // 原有策略：按占位符分割
    const parts = processedContent.split(/(\x00EDIT\d+\x00)/);
    parts.forEach((part) => {
      const match = part.match(/\x00EDIT(\d+)\x00/);
      if (match) {
        const blockIndex = parseInt(match[1]);
        if (blockIndex >= 0 && blockIndex < editBlocks.length) {
          segments.push({ type: 'edit', blockIndex });
        }
      } else if (part.trim()) {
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

  const rootClass = () =>
    [props.wrapperClass, 'prose prose-sm max-w-full wrap-break-words'].filter(Boolean).join(' ');

  // 分享页：已解析带标记内容，分段整体渲染并保留红/绿背景
  if (props.contentKind === 'resolved') {
    const segs = resolvedSegments();
    if (segs.length === 0 && props.content.trim()) {
      return (
        <div class={rootClass()}>
          <div innerHTML={renderMarkdownToHtml(props.content)} />
        </div>
      );
    }
    return (
      <div class={rootClass()}>
        <For each={segs}>
          {(seg) => (
            <>
              <Show when={seg.type === 'markdown'}>
                <div innerHTML={renderMarkdownToHtml(seg.content)} />
              </Show>
              <Show when={seg.type === 'edit-before'}>
                <div
                  class="my-3 p-2 sm:p-3 bg-red-50 border border-red-200 rounded-none"
                  role="region"
                  aria-label="修改前的内容"
                >
                  <div class="text-sm text-[rgb(var(--color-text-primary))] wrap-break-word">
                    <div innerHTML={renderMarkdownToHtml(seg.content)} />
                  </div>
                </div>
              </Show>
              <Show when={seg.type === 'edit-after'}>
                <div
                  class="my-3 p-2 sm:p-3 bg-[#f0fdf4] border border-green-200 rounded-none"
                  role="region"
                  aria-label="修改后的内容"
                >
                  <div class="text-sm text-[rgb(var(--color-text-primary))] wrap-break-word">
                    <div innerHTML={renderMarkdownToHtml(seg.content)} />
                  </div>
                </div>
              </Show>
            </>
          )}
        </For>
      </div>
    );
  }

  return (
    <div class={rootClass()}>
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
          {AI_CONTENT_DISCLAIMER}
        </div>
      </Show>
      
      {/* 渲染内容片段 */}
      <For each={contentSegments()}>
        {(segment) => (
          <>
            <Show when={segment.type === 'table-with-edit' && segment.tableBlock}>
              <TableWithEditBlocks
                tableBlock={segment.tableBlock!}
                editBlocks={editParseResult().editBlocks}
                initialEditDecisions={props.initialEditDecisions}
                readonly={props.readonly}
                messageId={props.messageId}
                onEditDecisionChange={props.onEditDecisionChange}
              />
            </Show>
            <Show when={segment.type === 'edit' && segment.blockIndex !== undefined}>
              {(() => {
                const block = editParseResult().editBlocks[segment.blockIndex!];
                const blockIndex = segment.blockIndex!;
                const blockId =
                  props.messageId != null ? `${props.messageId}-edit-${blockIndex}` : undefined;
                const readonly = props.readonly ?? false;
                const initialDecision = props.initialEditDecisions?.[blockIndex];
                return (
                  <EditBlock
                    blockId={readonly ? undefined : blockId}
                    context={block.context}
                    result={block.result}
                    description={block.description}
                    readonly={readonly}
                    initialDecision={initialDecision}
                    onDecisionChange={(decision) =>
                      props.onEditDecisionChange?.(blockIndex, decision)
                    }
                  />
                );
              })()}
            </Show>
            <Show when={segment.type === 'html' && segment.content}>
              {renderHtmlSegment(segment.content!)}
            </Show>
          </>
        )}
      </For>
    </div>
  );
};

export default MarkdownRenderer;

