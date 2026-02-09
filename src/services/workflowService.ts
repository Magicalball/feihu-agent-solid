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
import { addOrUpdateAssistantMessage, finishStreamingMessage, getCurrentMessages } from '../stores/chatStore';

/**
 * 构建 workflow 请求的 inputs 对象
 * 将业务数据拼装逻辑从组件下沉到 service 层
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
      const lines = buffer.split('\n\n');
      
      // 保留最后一个不完整的块
      buffer = lines.pop() || '';

      for (const line of lines) {
        if (line.startsWith('data: ')) {
          try {
            const data = JSON.parse(line.slice(6)) as WorkflowEventData;
            
            // 开发环境下输出详细日志
            if (import.meta.env.DEV) {
              console.log('[Workflow Event]', data.event, data);
            }
            
            // 处理 text_chunk 事件
            if (data.event === 'text_chunk') {
              const textChunk = data as TextChunkEvent;
              // 同时处理 text 和 reasoning_content
              addOrUpdateAssistantMessage(
                textChunk.data.text || '',                    // 正式内容
                textChunk.data.reasoning_content || '',       // 深度思考内容
                true                                          // isStreaming
              );
            } 
            // 处理 node_finished 事件中的错误
            else if (data.event === 'node_finished') {
              const nodeData = data as NodeFinishedEvent;
              
              // 如果节点执行失败，记录错误但不中断流程
              if (nodeData.data.status === 'failed' && nodeData.data.error) {
                console.warn(`节点 ${nodeData.data.node_id} 执行失败:`, nodeData.data.error);
              }
            }
            // 处理 workflow_finished 事件
            else if (data.event === 'workflow_finished') {
              const finishedData = data as WorkflowFinishedEvent;
              
              // 处理错误情况
              if (finishedData.data.status === 'failed') {
                const errorMsg = finishedData.data.error || 'Workflow 执行失败';
                addOrUpdateAssistantMessage(`❌ 错误：${errorMsg}`, '', false);
                finishStreamingMessage();
              }
              
              // 如果成功但没有收到 text_chunk，尝试从 outputs 中提取结果
              if (finishedData.data.status === 'succeeded') {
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
                
                finishStreamingMessage();
              }
            }
            
            // 调用外部事件处理器
            onEvent?.(data);
          } catch (e) {
            console.error('解析 SSE 数据失败:', e, line);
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

