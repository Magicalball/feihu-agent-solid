/**
 * 编辑块解析工具
 * 用于解析和提取消息中的 <edit> 标签内容
 */

/**
 * 编辑块数据接口
 */
export interface EditBlockData {
  id: string;              // 唯一标识
  context: string;         // 修改前内容
  result: string;          // 修改后内容
  description: string;     // 修改说明
  isComplete: boolean;     // 是否完整（已收到 </edit>）
}

/**
 * 解析结果接口
 */
export interface ParseEditResult {
  processedContent: string; // 处理后的内容（edit 块已替换为占位符）
  editBlocks: EditBlockData[]; // 提取的编辑块列表
}

/**
 * 解析 edit 标签内部结构
 * @param innerContent edit 标签内的内容
 * @returns 解析后的三个子标签内容
 */
export function parseEditInnerContent(innerContent: string): {
  context: string;
  result: string;
  description: string;
} {
  /**
   * 提取指定标签的内容
   * @param tagName 标签名称（如 'editcontext'）
   * @returns 标签内的文本内容（已 trim）
   */
  const extractTag = (tagName: string): string => {
    // 使用非贪婪匹配，支持大小写不敏感
    const regex = new RegExp(`<${tagName}>([\\s\\S]*?)<\\/${tagName}>`, 'i');
    const match = innerContent.match(regex);
    return match ? match[1].trim() : '';
  };
  
  return {
    context: extractTag('editcontext'),
    result: extractTag('editresult'),
    description: extractTag('editdescription'),
  };
}

/**
 * 提取所有 edit 块
 * @param content 原始内容
 * @returns 处理后的内容和编辑块列表
 */
export function extractEditBlocks(content: string): ParseEditResult {
  const editBlocks: EditBlockData[] = [];
  let blockIndex = 0;
  
  // 使用非贪婪匹配提取所有 <edit>...</edit> 块
  const processedContent = content.replace(/<edit>([\s\S]*?)<\/edit>/gi, (match, innerContent) => {
    // 解析内部结构
    const block = parseEditInnerContent(innerContent);
    const blockId = `edit-${blockIndex++}`;
    
    // 检查是否包含必要内容
    // 如果 context 和 result 都缺失，不创建编辑块，返回原内容
    if (!block.context.trim() && !block.result.trim()) {
      return match; // 返回原内容，不处理
    }
    
    // 创建编辑块数据
    editBlocks.push({
      id: blockId,
      context: block.context,
      result: block.result,
      description: block.description,
      isComplete: true, // 已收到完整的 </edit> 标签
    });
    
    // 使用占位符替换（与 MarkdownRenderer 的占位符格式区分）
    // 格式：\x00EDIT{index}\x00
    return `\x00EDIT${editBlocks.length - 1}\x00`;
  });
  
  return { processedContent, editBlocks };
}

/** 占位符格式：与 extractEditBlocks 中一致，供表格内 edit 检测与单元格匹配使用 */
export const EDIT_PLACEHOLDER_PATTERN = /\x00EDIT(\d+)\x00/;

/**
 * 检测 processedContent 中是否存在「表格块内包含 edit 占位符」的场景
 * 用于决定是否走「表格内 edit」渲染策略（先识别表格再在单元格内渲染 EditBlock）
 * @param processedContent 已执行 extractEditBlocks 后的内容（含 \x00EDITn\x00）
 */
export function hasTableBlockWithPlaceholder(processedContent: string): boolean {
  const tableBlockRegex = /(?:^\|.*\|\s*\n?)+/gm;
  let match: RegExpExecArray | null;
  while ((match = tableBlockRegex.exec(processedContent)) !== null) {
    if (EDIT_PLACEHOLDER_PATTERN.test(match[0])) return true;
  }
  return false;
}

/**
 * 从 processedContent 中提取第一个「包含 edit 占位符」的表格块，并返回其前/后内容
 * 仅当 hasTableBlockWithPlaceholder 为 true 时调用
 */
export function splitTableBlockWithPlaceholder(processedContent: string): {
  before: string;
  tableBlock: string;
  after: string;
} | null {
  const tableBlockRegex = /(?:^\|.*\|\s*\n?)+/gm;
  let match: RegExpExecArray | null;
  while ((match = tableBlockRegex.exec(processedContent)) !== null) {
    const block = match[0];
    if (EDIT_PLACEHOLDER_PATTERN.test(block)) {
      return {
        before: processedContent.slice(0, match.index),
        tableBlock: block,
        after: processedContent.slice(match.index + block.length),
      };
    }
  }
  return null;
}

/**
 * 检测是否包含未完成的 edit 标签
 * 用于流式处理时判断是否正在接收 edit 块
 * @param content 原始内容
 * @returns 如果存在未完成的 edit 标签（有 <edit> 但没有对应的 </edit>），返回 true
 */
export function hasIncompleteEditTag(content: string): boolean {
  // 统计 <edit> 和 </edit> 的数量
  const openMatches = content.match(/<edit>/gi);
  const closeMatches = content.match(/<\/edit>/gi);
  
  const openCount = openMatches ? openMatches.length : 0;
  const closeCount = closeMatches ? closeMatches.length : 0;
  
  // 如果开始标签数量大于结束标签数量，说明有未完成的标签
  return openCount > closeCount;
}

/**
 * 按决策将 edit 块固化为文本：
 * - accepted -> 修改后
 * - rejected -> 修改前
 * - pending  -> 保留原 edit 块
 */
export function materializeEdits(
  content: string,
  decisions: Array<'pending' | 'accepted' | 'rejected'>
): string {
  let blockIndex = 0;
  return content.replace(/<edit>([\s\S]*?)<\/edit>/gi, (match, innerContent) => {
    const { context, result } = parseEditInnerContent(innerContent);
    // 非法 edit 块保留原样
    if (!context.trim() && !result.trim()) {
      blockIndex += 1;
      return match;
    }
    const decision = decisions[blockIndex] ?? 'pending';
    blockIndex += 1;
    if (decision === 'accepted') return result;
    if (decision === 'rejected') return context;
    return match;
  });
}

