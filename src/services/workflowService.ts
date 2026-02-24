import { getAgentApiUrl, getAuthHeaders } from './config';
import type { 
  WorkflowRunRequest, 
  WorkflowEventData, 
  WorkflowFinishedEvent, 
  NodeFinishedEvent,
  WorkflowRunResult,
  FileInput,
  TextChunkEvent
} from '../types/workflow';
import { addOrUpdateAssistantMessage, addAssistantPlaceholder, finishStreamingMessage, getCurrentMessages, removeLastMessageIfPlaceholder, STREAMING_PLACEHOLDER_TEXT } from '../stores/chatStore';

/**
 * 构建 workflow 请求的 inputs 对象
 * 将业务数据拼装逻辑从组件下沉到 service 层
 * 官方 API：inputs 为键值对，文件列表类型变量的值为数组，每项含 type、transfer_method、upload_file_id/url
 */
export const buildWorkflowInputs = (
  content: string,
  textVariable: string,
  files: FileInput[],
  fileVariable: string | null
): Record<string, any> => {
  const inputs: Record<string, any> = {};
  inputs[textVariable] = content;

  // 如果有上传的文件，添加到 inputs 中作为文件变量的值（对象格式，不是数组）
  // 根据官方 API 文档：文件变量必须是对象格式
  // 字段顺序：transfer_method → upload_file_id/url → type
  if (files.length > 0 && fileVariable) {
    const first = files[0];
    inputs[fileVariable] = {
      transfer_method: first.transfer_method,
      ...(first.transfer_method === 'local_file' && { upload_file_id: first.upload_file_id }),
      ...(first.transfer_method === 'remote_url' && { url: first.remote_url }),
      type: first.type,
    };
  }

  return inputs;
};

/**
 * 从 workflow outputs 中提取文本结果
 * 策略：按优先级查找常见的输出变量名
 */
function extractResultFromOutputs(outputs: Record<string, any>): string | null {
  // 优先级顺序：result > output > text > answer > response
  const priorityKeys = ['result', 'output', 'text', 'answer', 'response', 'content'];
  
  for (const key of priorityKeys) {
    if (outputs[key] !== undefined && outputs[key] !== null) {
      const value = outputs[key];
      // 如果是字符串，直接返回
      if (typeof value === 'string') {
        return value;
      }
      // 如果是对象，尝试提取其中的文本字段
      if (typeof value === 'object') {
        for (const subKey of priorityKeys) {
          if (value[subKey] && typeof value[subKey] === 'string') {
            return value[subKey];
          }
        }
        // 如果找不到，返回 JSON 字符串
        return JSON.stringify(value, null, 2);
      }
      // 其他类型转换为字符串
      return String(value);
    }
  }
  
  // 如果找不到优先级字段，返回第一个非系统字段的值
  const systemKeys = ['sys.', 'sys_'];
  for (const [key, value] of Object.entries(outputs)) {
    if (!systemKeys.some(sk => key.startsWith(sk))) {
      if (typeof value === 'string') {
        return value;
      }
      return JSON.stringify(value, null, 2);
    }
  }
  
  return null;
}

/**
 * 解析文本中的 `<think>` 和 `</think>` 标签
 * 标签作为分隔符，不是包裹内容
 * 
 * @param text 当前 chunk 的文本
 * @param isInReasoningMode 当前是否在深度思考模式中（输入/输出）
 * @param reasoningBuffer 深度思考内容缓冲区（输入/输出）
 * @returns { text: 正常内容, reasoningContent: 深度思考内容, isInReasoningMode: 更新后的状态, reasoningBuffer: 更新后的缓冲区 }
 */
function parseReasoningTags(
  text: string,
  isInReasoningMode: boolean,
  reasoningBuffer: string,
  reasoningSentLength: number  // 已发送的缓冲区长度
): { 
  text: string; 
  reasoningContent: string;     // 只返回新增的内容
  isInReasoningMode: boolean;
  reasoningBuffer: string;
  reasoningSentLength: number;  // 更新后的已发送长度
} {
  let normalText = '';
  let reasoningContent = '';
  let currentMode = isInReasoningMode;
  let currentBuffer = reasoningBuffer;
  let updatedSentLength = reasoningSentLength;  // 跟踪已发送长度
  
  let remainingText = text;
  
  while (remainingText.length > 0) {
    if (currentMode) {
      // 当前在深度思考模式中，查找结束标签
      const endTagIndex = remainingText.indexOf('</think>');
      
      if (endTagIndex !== -1) {
        // 找到结束标签
        // 结束标签之前的内容是深度思考内容
        reasoningContent += currentBuffer + remainingText.slice(0, endTagIndex);
        currentBuffer = '';
        currentMode = false;
        updatedSentLength = 0;  // 重置已发送长度（深度思考模式结束）
        
        // 结束标签之后的内容是正常内容
        remainingText = remainingText.slice(endTagIndex + '</think>'.length);
      } else {
        // 没有找到结束标签，整个 chunk 都是深度思考内容
        // 将内容添加到缓冲区
        currentBuffer += remainingText;
        
        // 关键修改：只返回新增的内容，而不是整个缓冲区
        const newContent = currentBuffer.slice(updatedSentLength);
        reasoningContent = newContent;  // 只返回新增部分
        updatedSentLength = currentBuffer.length;  // 更新已发送长度
        
        remainingText = '';
      }
    } else {
      // 当前不在深度思考模式中，查找开始标签
      const startTagIndex = remainingText.indexOf('<think>');
      
      if (startTagIndex !== -1) {
        // 找到开始标签
        // 开始标签之前的内容是正常内容
        normalText += remainingText.slice(0, startTagIndex);
        
        // 切换到深度思考模式
        currentMode = true;
        currentBuffer = '';
        
        // 开始标签之后的内容继续处理
        remainingText = remainingText.slice(startTagIndex + '<think>'.length);
      } else {
        // 没有找到开始标签，整个 chunk 都是正常内容
        normalText += remainingText;
        remainingText = '';
      }
    }
  }
  
  // 关键修改：如果还在深度思考模式中且有缓冲区内容，只返回新增部分
  // 这确保在流式输出过程中，即使没有找到结束标签，也能实时更新深度思考内容
  if (currentMode && currentBuffer && !reasoningContent) {
    const newContent = currentBuffer.slice(updatedSentLength);
    reasoningContent = newContent;
    updatedSentLength = currentBuffer.length;
  }
  
  return {
    text: normalText,
    reasoningContent: reasoningContent,
    isInReasoningMode: currentMode,
    reasoningBuffer: currentBuffer,
    reasoningSentLength: updatedSentLength  // 返回更新后的长度
  };
}

/**
 * 通过 GET API 获取 workflow 执行结果（备用方案）
 * 当流式响应中没有结果时使用
 */
export const getWorkflowRunResult = async (
  workflowRunId: string
): Promise<WorkflowRunResult> => {
  const apiUrl = getAgentApiUrl();
  const response = await fetch(
    `${apiUrl}/workflows/run/${workflowRunId}`,
    {
      method: 'GET',
      headers: getAuthHeaders(),
    }
  );

  if (!response.ok) {
    const error = await response.json().catch(() => ({ message: '获取结果失败' }));
    throw new Error(error.message || `HTTP ${response.status}`);
  }

  return await response.json();
};

// 执行 Workflow（流式模式）
export const runWorkflowStreaming = async (
  request: WorkflowRunRequest,
  onEvent?: (event: WorkflowEventData) => void,
  abortSignal?: AbortSignal
): Promise<void> => {
  const apiUrl = getAgentApiUrl();
  const response = await fetch(`${apiUrl}/workflows/run`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify({
      ...request,
      response_mode: 'streaming',
    }),
    signal: abortSignal,
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ message: '请求失败' }));
    throw new Error(error.message || `HTTP ${response.status}`);
  }

  if (!response.body) {
    throw new Error('响应体为空');
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  // run 成功、尚未有流式输出前：先显示 bot 头像 +「正在处理任务...」
  addAssistantPlaceholder();

  // 维护深度思考模式状态（用于处理跨 chunk 的标签）
  let isInReasoningMode = false;  // 当前是否在深度思考模式中
  let reasoningBuffer = '';        // 深度思考内容缓冲区（用于跨 chunk）
  let reasoningSentLength = 0;     // 已发送的缓冲区长度（用于避免重复）

  try {
    while (true) {
      // 检查是否已取消
      if (abortSignal?.aborted) {
        await reader.cancel();
        break;
      }

      const { done, value } = await reader.read();
      
      if (done) {
        finishStreamingMessage();
        break;
      }

      buffer += decoder.decode(value, { stream: true });
      // 兼容 \r\n 换行：先归一化为 \n，再按双换行分块
      const normalized = buffer.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
      const lines = normalized.split('\n\n');

      // 保留最后一个不完整的块
      buffer = lines.pop() || '';

      for (const block of lines) {
        // 块内可能有多行、多事件；兼容 "data: {...}" 与裸 "{...}"（NDJSON）
        const blockLines = block.split('\n').map((l) => l.trim()).filter(Boolean);
        for (const line of blockLines) {
          const jsonStr = line.startsWith('data:') ? line.replace(/^data:\s*/, '').trim() : line;
          if (!jsonStr || !jsonStr.startsWith('{')) continue;
          try {
            const data = JSON.parse(jsonStr) as WorkflowEventData;

            // 开发环境下输出详细日志
            if (import.meta.env.DEV) {
              console.log('[Workflow Event]', data.event, data);
            }

            // 处理 text_chunk 事件
            if (data.event === 'text_chunk') {
              const textChunk = data as TextChunkEvent;
              const text = textChunk.data.text || '';
              
              // 解析 text 中的标签（使用状态和缓冲区）
              const parsed = parseReasoningTags(text, isInReasoningMode, reasoningBuffer, reasoningSentLength);
              
              // 更新状态
              isInReasoningMode = parsed.isInReasoningMode;
              reasoningBuffer = parsed.reasoningBuffer;
              reasoningSentLength = parsed.reasoningSentLength;  // 更新已发送长度
              
              // 合并解析出的 reasoningContent 和 API 返回的 reasoning_content
              const reasoningContent = parsed.reasoningContent + (textChunk.data.reasoning_content || '');
              
              // 同时处理 text（正常内容）和 reasoningContent（深度思考内容，只包含新增部分）
              addOrUpdateAssistantMessage(
                parsed.text,              // 正常内容
                reasoningContent,          // 深度思考内容（只包含新增部分 + API 字段）
                true                      // isStreaming
              );
            } 
            // 处理 node_finished：本轮输出结束，结束当前输出框并新开「正在处理任务...」
            else if (data.event === 'node_finished') {
              const nodeData = data as NodeFinishedEvent;
              if (nodeData.data.status === 'failed' && nodeData.data.error) {
                console.warn(`节点 ${nodeData.data.node_id} 执行失败:`, nodeData.data.error);
              }
              const msgs = getCurrentMessages();
              const last = msgs[msgs.length - 1];
              const hasRealContent = last?.role === 'assistant' && last.content !== STREAMING_PLACEHOLDER_TEXT && (last.content?.trim()?.length ?? 0) > 0;
              if (hasRealContent) {
                finishStreamingMessage();
                addAssistantPlaceholder();
              }
            }
            // 处理 node_started：新节点开始，若上一轮已有内容则结束当前输出框并新开「正在处理任务...」
            else if (data.event === 'node_started') {
              const msgs = getCurrentMessages();
              const last = msgs[msgs.length - 1];
              const hasRealContent = last?.role === 'assistant' && last.content !== STREAMING_PLACEHOLDER_TEXT && (last.content?.trim()?.length ?? 0) > 0;
              if (hasRealContent) {
                finishStreamingMessage();
                addAssistantPlaceholder();
              }
            }
            // 处理 workflow_finished 事件
            else if (data.event === 'workflow_finished') {
              const finishedData = data as WorkflowFinishedEvent;
              
              // 先结束流式状态，再移除若仍为占位的气泡（workflow 结束时不再展示「请稍等，正在处理任务...」）
              finishStreamingMessage();
              removeLastMessageIfPlaceholder();

              // 处理错误情况
              if (finishedData.data.status === 'failed') {
                const errorMsg = finishedData.data.error || 'Workflow 执行失败';
                addOrUpdateAssistantMessage(`❌ 错误：${errorMsg}`, '', false);
              }
              // 如果成功但没有收到 text_chunk，尝试从 outputs 中提取结果
              else if (finishedData.data.status === 'succeeded') {
                const outputs = finishedData.data.outputs;
                
                // 检查是否已经有流式消息（说明收到了 text_chunk）
                const currentMessages = getCurrentMessages();
                const lastMessage = currentMessages[currentMessages.length - 1];
                const hasStreamingContent = lastMessage && 
                                          lastMessage.role === 'assistant' && 
                                          lastMessage.content.trim().length > 0;
                
                // 如果没有流式内容，尝试从 outputs 中提取
                if (!hasStreamingContent && outputs && Object.keys(outputs).length > 0) {
                  const resultText = extractResultFromOutputs(outputs);
                  if (resultText) {
                    addOrUpdateAssistantMessage(resultText, '', false);
                  } else {
                    // 如果无法提取，显示完整的 outputs（JSON 格式）
                    addOrUpdateAssistantMessage(
                      `结果：\n\`\`\`json\n${JSON.stringify(outputs, null, 2)}\n\`\`\``,
                      '',
                      false
                    );
                  }
                }
                // 如果仍然没有内容，使用 GET API 作为备用方案
                else if (!hasStreamingContent) {
                  try {
                    const result = await getWorkflowRunResult(finishedData.workflow_run_id);
                    if (result.outputs && Object.keys(result.outputs).length > 0) {
                      const resultText = extractResultFromOutputs(result.outputs);
                      if (resultText) {
                        addOrUpdateAssistantMessage(resultText, '', false);
                      }
                    }
                  } catch (error) {
                    console.error('获取 workflow 结果失败:', error);
                    // 不抛出错误，避免影响用户体验
                  }
                }
              }
            }
            
            // 调用外部事件处理器
            onEvent?.(data);
          } catch (e) {
            console.error('解析 SSE 数据失败:', e, jsonStr?.slice(0, 80));
          }
        }
      }
    }
  } catch (error) {
    // 如果是取消操作，不需要抛出错误
    if (abortSignal?.aborted) {
      return;
    }
    finishStreamingMessage();
    throw error;
  } finally {
    // 移除：不再在 finally 中发送缓冲区内容
    // 原因：内容已经在流式过程中通过 parseReasoningTags 返回并发送过了
    // 如果再次发送会导致重复
    reader.releaseLock();
  }
};

// 执行 Workflow（阻塞模式）
export const runWorkflowBlocking = async (
  request: WorkflowRunRequest
): Promise<any> => {
  const apiUrl = getAgentApiUrl();
  const response = await fetch(`${apiUrl}/workflows/run`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify({
      ...request,
      response_mode: 'blocking',
    }),
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ message: '请求失败' }));
    throw new Error(error.message || `HTTP ${response.status}`);
  }

  return await response.json();
};

