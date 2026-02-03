# Workflow 流式结果提取修改方案

## 一、问题分析

### 1.1 当前问题

根据用户反馈和实际响应数据，存在以下问题：

1. **缺少 `text_chunk` 事件**：当前收到的流式响应中只包含：
   - `workflow_started` - workflow 开始执行
   - `node_started` - 节点开始执行
   - `node_finished` - 节点执行结束
   - `workflow_finished` - workflow 执行结束
   - **但没有收到 `text_chunk` 事件**（用于流式输出文本内容）

2. **结果无法显示**：由于没有 `text_chunk` 事件，无法流式打印出 workflow 返回的 result 结果

3. **`workflow_finished` 中的 `outputs` 为空**：从用户提供的数据看，`workflow_finished` 事件中的 `outputs` 字段为 `{}`，可能表示：
   - Workflow 配置问题（输出节点未正确配置）
   - 或者结果需要通过其他方式获取

### 1.2 官方 API 文档分析

根据官方 API 文档，流式响应应该包含以下事件类型：

1. **`text_chunk`** - 文本片段（流式输出）
   ```json
   {
     "event": "text_chunk",
     "task_id": "...",
     "workflow_run_id": "...",
     "data": {
       "text": "文本内容",
       "from_variable_selector": ["node_id", "variable_name"]
     }
   }
   ```

2. **`workflow_finished`** - Workflow 执行结束
   ```json
   {
     "event": "workflow_finished",
     "task_id": "...",
     "workflow_run_id": "...",
     "data": {
       "id": "...",
       "workflow_id": "...",
       "status": "succeeded",
       "outputs": {...},  // 最终输出结果
       "error": null,
       "elapsed_time": 0.324,
       "total_tokens": 63127864,
       "total_steps": 1,
       "created_at": 1679586595,
       "finished_at": 1679976595
     }
   }
   ```

3. **备用方案 - GET API**：如果流式响应中没有结果，可以通过以下 API 获取：
   ```
   GET /workflows/run/:workflow_run_id
   ```

## 二、当前实现分析

### 2.1 代码位置

**文件**：`src/services/workflowService.ts`

**当前实现**：
```typescript
// 处理 text_chunk 事件
if (data.event === 'text_chunk') {
  addOrUpdateAssistantMessage(data.data.text, true);
} else if (data.event === 'workflow_finished') {
  finishStreamingMessage();
}
```

### 2.2 问题点

1. ✅ **已处理 `text_chunk` 事件**：代码已经正确实现了 `text_chunk` 事件的处理
2. ❌ **未处理 `workflow_finished.outputs`**：当没有 `text_chunk` 事件时，没有从 `workflow_finished` 的 `outputs` 中提取结果
3. ❌ **未实现备用 GET API**：没有实现通过 GET API 获取最终结果的备用方案
4. ❌ **未处理错误情况**：当 `workflow_finished` 的 `status` 为 `failed` 时，没有提取 `error` 信息并显示给用户

## 三、修改方案

### 3.1 方案概述

采用**多层级结果提取策略**：

1. **优先级 1**：处理 `text_chunk` 事件（流式输出，最佳体验）
2. **优先级 2**：从 `workflow_finished.outputs` 中提取结果（如果 `text_chunk` 不存在）
3. **优先级 3**：通过 GET API 获取最终结果（备用方案）
4. **错误处理**：提取并显示 `workflow_finished.error` 或 `node_finished.error`

### 3.2 详细修改方案

#### 3.2.1 类型定义增强

**文件**：`src/types/workflow.ts`

需要添加或修改：

```typescript
// 增强 WorkflowFinishedEvent，确保 outputs 类型明确
export interface WorkflowFinishedEvent {
  event: 'workflow_finished';
  task_id: string;
  workflow_run_id: string;
  data: {
    id: string;
    workflow_id: string;
    status: WorkflowStatus;
    outputs?: Record<string, any>;  // 明确为对象类型，可能包含结果
    error?: string;
    elapsed_time?: number;
    total_tokens?: number;
    total_steps: number;
    created_at: number;
    finished_at: number;
  };
}

// 添加获取 workflow 结果的响应类型
export interface WorkflowRunResult {
  id: string;
  workflow_id: string;
  status: WorkflowStatus;
  inputs: Record<string, any>;
  outputs: Record<string, any> | null;  // 可能为 null
  error: string | null;
  total_steps: number;
  total_tokens: number;
  created_at: number;
  finished_at: number;
  elapsed_time: number;
}
```

#### 3.2.2 服务层修改

**文件**：`src/services/workflowService.ts`

**修改点 1**：增强 `workflow_finished` 事件处理

```typescript
// 处理 workflow_finished 事件
else if (data.event === 'workflow_finished') {
  const finishedData = data as WorkflowFinishedEvent;
  
  // 处理错误情况
  if (finishedData.data.status === 'failed') {
    const errorMsg = finishedData.data.error || 'Workflow 执行失败';
    addOrUpdateAssistantMessage(`❌ 错误：${errorMsg}`, false);
    finishStreamingMessage();
    return;
  }
  
  // 如果成功但没有收到 text_chunk，尝试从 outputs 中提取结果
  if (finishedData.data.status === 'succeeded') {
    const outputs = finishedData.data.outputs;
    
    // 检查是否已经有流式消息（说明收到了 text_chunk）
    const lastMessage = messages[messages.length - 1];
    const hasStreamingContent = lastMessage && 
                                lastMessage.role === 'assistant' && 
                                lastMessage.content.trim().length > 0;
    
    // 如果没有流式内容，尝试从 outputs 中提取
    if (!hasStreamingContent && outputs && Object.keys(outputs).length > 0) {
      // 提取 outputs 中的文本结果
      // 策略：查找常见的输出变量名，如 'result', 'output', 'text', 'answer' 等
      const resultText = extractResultFromOutputs(outputs);
      if (resultText) {
        addOrUpdateAssistantMessage(resultText, false);
      } else {
        // 如果无法提取，显示完整的 outputs（JSON 格式）
        addOrUpdateAssistantMessage(
          `结果：\n\`\`\`json\n${JSON.stringify(outputs, null, 2)}\n\`\`\``,
          false
        );
      }
    }
    
    finishStreamingMessage();
  }
}
```

**修改点 2**：添加结果提取辅助函数

```typescript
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
```

**修改点 3**：添加备用 GET API 方法

```typescript
/**
 * 通过 GET API 获取 workflow 执行结果（备用方案）
 * 当流式响应中没有结果时使用
 */
export const getWorkflowRunResult = async (
  workflowRunId: string
): Promise<WorkflowRunResult> => {
  const response = await fetch(
    `${API_BASE_URL}/workflows/run/${workflowRunId}`,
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
```

**修改点 4**：在 `runWorkflowStreaming` 中集成备用方案

```typescript
// 在 runWorkflowStreaming 函数中，当 workflow_finished 时
else if (data.event === 'workflow_finished') {
  const finishedData = data as WorkflowFinishedEvent;
  const workflowRunId = finishedData.workflow_run_id;
  
  // ... 前面的错误处理和 outputs 提取逻辑 ...
  
  // 如果仍然没有内容，使用 GET API 作为备用方案
  if (!hasStreamingContent && finishedData.data.status === 'succeeded') {
    try {
      const result = await getWorkflowRunResult(workflowRunId);
      if (result.outputs && Object.keys(result.outputs).length > 0) {
        const resultText = extractResultFromOutputs(result.outputs);
        if (resultText) {
          addOrUpdateAssistantMessage(resultText, false);
        }
      }
    } catch (error) {
      console.error('获取 workflow 结果失败:', error);
      // 不抛出错误，避免影响用户体验
    }
  }
  
  finishStreamingMessage();
}
```

#### 3.2.3 错误处理增强

**修改点**：处理 `node_finished` 事件中的错误

```typescript
// 处理 node_finished 事件中的错误
else if (data.event === 'node_finished') {
  const nodeData = data as NodeFinishedEvent;
  
  // 如果节点执行失败，记录错误但不中断流程
  if (nodeData.data.status === 'failed' && nodeData.data.error) {
    console.warn(`节点 ${nodeData.data.node_id} 执行失败:`, nodeData.data.error);
    // 可以选择性地显示警告信息
    // showToast(`节点执行失败: ${nodeData.data.error}`, 'warning', 3000);
  }
  
  // 调用外部事件处理器
  onEvent?.(data);
}
```

### 3.3 调试和日志增强

**修改点**：添加详细的日志输出，便于调试

```typescript
// 在解析 SSE 数据时添加日志
try {
  const data = JSON.parse(line.slice(6)) as WorkflowEventData;
  
  // 开发环境下输出详细日志
  if (import.meta.env.DEV) {
    console.log('[Workflow Event]', data.event, data);
  }
  
  // 处理各种事件...
} catch (e) {
  console.error('解析 SSE 数据失败:', e, line);
}
```

## 四、实施步骤

### 步骤 1：更新类型定义
- 修改 `src/types/workflow.ts`
- 添加 `WorkflowRunResult` 类型
- 增强 `WorkflowFinishedEvent` 类型

### 步骤 2：修改 workflowService.ts
- 添加 `extractResultFromOutputs` 辅助函数
- 添加 `getWorkflowRunResult` 备用 API 方法
- 增强 `workflow_finished` 事件处理逻辑
- 增强 `node_finished` 错误处理
- 添加调试日志

### 步骤 3：测试验证
- 测试场景 1：有 `text_chunk` 事件的正常流程
- 测试场景 2：没有 `text_chunk`，但有 `workflow_finished.outputs` 的情况
- 测试场景 3：`outputs` 为空，需要使用 GET API 的情况
- 测试场景 4：workflow 执行失败的情况

## 五、注意事项

### 5.1 Workflow 配置检查

**重要**：如果始终收不到 `text_chunk` 事件，需要检查：

1. **Workflow 配置**：
   - 确认 workflow 的最后一步（输出节点）是否正确配置
   - 确认输出节点的变量名和类型
   - 确认输出节点是否设置为可流式输出

2. **输出变量名**：
   - 不同 workflow 的输出变量名可能不同
   - 需要根据实际 workflow 配置调整 `extractResultFromOutputs` 中的优先级列表

### 5.2 性能考虑

1. **GET API 调用**：
   - 只在必要时调用（没有流式内容且 `outputs` 为空）
   - 添加适当的错误处理，避免阻塞用户界面

2. **结果提取策略**：
   - `extractResultFromOutputs` 函数应该足够灵活，能够处理各种 outputs 结构
   - 如果无法自动提取，显示 JSON 格式的完整 outputs，让用户能够看到结果

### 5.3 用户体验

1. **错误提示**：
   - 当 workflow 执行失败时，清晰显示错误信息
   - 区分节点错误和 workflow 错误

2. **加载状态**：
   - 如果使用 GET API 作为备用方案，可能需要显示加载状态
   - 但要注意不要与流式输出的体验冲突

## 六、预期效果

修改完成后，应该能够：

1. ✅ **流式显示 `text_chunk` 内容**（如果 workflow 支持）
2. ✅ **从 `workflow_finished.outputs` 中提取并显示结果**（如果没有 `text_chunk`）
3. ✅ **通过 GET API 获取最终结果**（备用方案）
4. ✅ **正确显示错误信息**（当 workflow 或节点执行失败时）
5. ✅ **提供详细的调试日志**（开发环境下）

## 七、后续优化建议

1. **配置化输出变量名**：
   - 可以通过 `/parameters` API 获取输出变量名配置
   - 动态调整 `extractResultFromOutputs` 的优先级

2. **结果格式化**：
   - 根据输出类型（文本、JSON、Markdown 等）进行不同的格式化
   - 支持 Markdown 渲染、代码高亮等

3. **结果缓存**：
   - 缓存 workflow 执行结果，避免重复调用 GET API

4. **实时状态显示**：
   - 显示 workflow 执行进度（基于 `node_started` 和 `node_finished` 事件）
   - 显示当前执行的节点信息

