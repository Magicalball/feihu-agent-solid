# Solid 项目 API 调用实现分析

## 一、API 配置

### 1.1 基础配置 (`src/services/config.ts`)

```1:10:src/services/config.ts
// API 配置

export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://192.168.12.153/v1';
export const API_KEY = import.meta.env.VITE_API_KEY || '';

export const getAuthHeaders = () => ({
  'Authorization': `Bearer ${API_KEY}`,
  'Content-Type': 'application/json',
});
```

**配置说明：**
- **API_BASE_URL**: 从环境变量 `VITE_API_BASE_URL` 读取，默认值为 `http://192.168.12.153/v1`
- **API_KEY**: 从环境变量 `VITE_API_KEY` 读取，用于 Bearer Token 认证
- **认证方式**: 使用 Bearer Token，通过 `Authorization` 头传递

---

## 二、API 端点清单

### 2.1 参数配置接口

#### GET `/parameters`
**功能**: 获取应用参数配置（用户输入表单配置、文件上传配置等）

**实现位置**: `src/services/parameterService.ts`

```8:20:src/services/parameterService.ts
export const fetchParameters = async (): Promise<ParameterResponse> => {
  const response = await fetch(`${API_BASE_URL}/parameters`, {
    method: 'GET',
    headers: getAuthHeaders(),
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ message: '获取参数配置失败' }));
    throw new Error(error.message || `HTTP ${response.status}`);
  }

  return await response.json();
};
```

**请求参数**: 无

**响应类型**: `ParameterResponse`（包含 `user_input_form`、`file_upload`、`system_parameters` 等）

**调用位置**: 
- `src/App.tsx` - 应用初始化时调用

---

#### GET `/info`
**功能**: 获取应用基本信息

**实现位置**: `src/services/parameterService.ts`

```25:37:src/services/parameterService.ts
export const fetchAppInfo = async (): Promise<AppInfo> => {
  const response = await fetch(`${API_BASE_URL}/info`, {
    method: 'GET',
    headers: getAuthHeaders(),
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ message: '获取应用信息失败' }));
    throw new Error(error.message || `HTTP ${response.status}`);
  }

  return await response.json();
};
```

**请求参数**: 无

**响应类型**: `AppInfo`（包含 `name`、`description`、`tags`、`mode`、`author_name`）

---

### 2.2 文件上传接口

#### POST `/files/upload`
**功能**: 上传本地文件到服务器

**实现位置**: `src/services/fileService.ts`

```7:37:src/services/fileService.ts
export const uploadFile = async (file: File): Promise<{ fileId: string; type: DocumentType }> => {
  const formData = new FormData();
  formData.append('file', file);
  
  // 添加 user 参数，必须和发送消息接口传入的 user 保持一致
  const userId = getOrCreateUserId();
  formData.append('user', userId);

  const response = await fetch(`${API_BASE_URL}/files/upload`, {
    method: 'POST',
    headers: {
      'Authorization': getAuthHeaders().Authorization,
      // 注意：multipart/form-data 不需要手动设置 Content-Type，浏览器会自动设置
    },
    body: formData,
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ message: '文件上传失败' }));
    throw new Error(error.message || '文件上传失败');
  }

  const result = await response.json();
  // 根据 API 文档，返回的字段是 id，不是 upload_file_id
  const fileId = result.id;
  
  // 推断文件类型
  const type = getDocumentTypeFromMime(file.type) || getDocumentTypeFromExtension(file.name);
  
  return { fileId, type };
};
```

**请求参数**:
- `file`: File 对象（通过 FormData 传递）
- `user`: 用户 ID（通过 FormData 传递，必须与消息发送接口的 user 保持一致）

**请求头**:
- `Authorization`: Bearer Token
- `Content-Type`: 由浏览器自动设置为 `multipart/form-data`（不手动设置）

**响应**: 
```json
{
  "id": "string"  // 文件 ID，用于后续 workflow 请求
}
```

**调用位置**:
- `src/components/FileUploadMenu.tsx` - 用户选择本地文件时调用

---

### 2.3 Workflow 执行接口

#### POST `/workflows/run` (流式模式)
**功能**: 执行 Workflow，使用 Server-Sent Events (SSE) 流式返回结果

**实现位置**: `src/services/workflowService.ts`

```79:209:src/services/workflowService.ts
// 执行 Workflow（流式模式）
export const runWorkflowStreaming = async (
  request: WorkflowRunRequest,
  onEvent?: (event: WorkflowEventData) => void
): Promise<void> => {
  const response = await fetch(`${API_BASE_URL}/workflows/run`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify({
      ...request,
      response_mode: 'streaming',
    }),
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
              addOrUpdateAssistantMessage(data.data.text, true);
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
                addOrUpdateAssistantMessage(`❌ 错误：${errorMsg}`, false);
                finishStreamingMessage();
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
                // 如果仍然没有内容，使用 GET API 作为备用方案
                else if (!hasStreamingContent) {
                  try {
                    const result = await getWorkflowRunResult(finishedData.workflow_run_id);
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
    finishStreamingMessage();
    throw error;
  }
};
```

**请求参数** (`WorkflowRunRequest`):
```typescript
{
  inputs: Record<string, any>;      // 动态构建的输入参数
  response_mode: 'streaming';        // 固定为 'streaming'
  user: string;                      // 用户 ID（与文件上传保持一致）
  files?: Array<object>;             // 文件列表（可选，已废弃，改用 inputs 中的文件变量）
  trace_id?: string;                 // 追踪 ID（可选）
}
```

**inputs 构建逻辑** (`src/components/ChatInput.tsx`):
- 文本输入：根据 `/parameters` 返回的 `user_input_form` 配置，查找 `paragraph` 或 `text-input` 类型，使用其 `variable` 作为 key
- 文件输入：根据配置中的文件变量名（如 `files`），将文件列表作为数组值传递

**文件对象格式** (`FileInput`):
```typescript
{
  type: DocumentType;                // 文档类型（如 'PDF', 'DOCX' 等）
  transfer_method: 'local_file' | 'remote_url';
  upload_file_id?: string;           // 本地文件时使用（从上传接口获取）
  remote_url?: string;               // 远程 URL 时使用
}
```

**响应格式**: Server-Sent Events (SSE)，事件类型包括：
- `workflow_started`: Workflow 开始执行
- `node_started`: 节点开始执行
- `text_chunk`: 文本流片段（实时更新消息）
- `node_finished`: 节点执行完成
- `workflow_finished`: Workflow 执行完成

**调用位置**:
- `src/components/ChatInput.tsx` - 用户发送消息时调用

---

#### POST `/workflows/run` (阻塞模式)
**功能**: 执行 Workflow，等待完成后返回完整结果

**实现位置**: `src/services/workflowService.ts`

```211:230:src/services/workflowService.ts
// 执行 Workflow（阻塞模式）
export const runWorkflowBlocking = async (
  request: WorkflowRunRequest
): Promise<any> => {
  const response = await fetch(`${API_BASE_URL}/workflows/run`, {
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
```

**请求参数**: 与流式模式相同，但 `response_mode` 为 `'blocking'`

**响应**: 完整的 `CompletionResponse` 对象

**调用位置**: 当前项目中未使用（仅作为备用方案）

---

#### GET `/workflows/run/{workflow_run_id}`
**功能**: 获取 Workflow 执行结果（备用方案，当流式响应中没有结果时使用）

**实现位置**: `src/services/workflowService.ts`

```59:76:src/services/workflowService.ts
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

**请求参数**: 
- `workflow_run_id`: Workflow 执行 ID（从 `workflow_finished` 事件中获取）

**响应类型**: `WorkflowRunResult`

**调用位置**: 
- `src/services/workflowService.ts` - 在流式模式中，当没有收到 `text_chunk` 且 `outputs` 为空时作为备用方案调用

---

## 三、参数配置详解

### 3.1 用户输入表单配置 (`user_input_form`)

从 `/parameters` 接口返回的 `user_input_form` 数组，每个元素包含：

- **`text-input`**: 单行文本输入框
- **`paragraph`**: 多行文本输入框
- **`select`**: 下拉选择框
- **`file`**: 文件上传输入框

**关键字段**:
- `variable`: 变量名，用于构建 `inputs` 对象的 key
- `label`: 显示标签
- `required`: 是否必填
- `default`: 默认值

**使用方式** (`src/components/ChatInput.tsx`):
```typescript
// 查找文本输入变量名
const textVar = textInputVariable(); // 从配置中提取
inputs[textVar] = content; // 用户输入的文本
```

---

### 3.2 文件上传配置 (`file_upload`)

**顶层配置**:
- `enabled`: 是否启用文件上传
- `allowed_file_types`: 允许的文件类型（如 `['document', 'image']`）
- `allowed_file_extensions`: 允许的文件扩展名
- `number_limits`: 文件数量限制

**类型配置** (如 `document`):
- `enabled`: 是否启用该类型
- `number_limits`: 该类型的数量限制
- `transfer_methods`: 支持的传输方式（`['local_file', 'remote_url']`）

**使用方式** (`src/components/FileUploadMenu.tsx`):
- 根据配置显示/隐藏上传功能
- 根据 `number_limits` 限制文件数量
- 根据 `transfer_methods` 显示对应的上传方式

---

### 3.3 系统参数 (`system_parameters`)

- `file_size_limit`: 文件大小限制（MB）
- `image_file_size_limit`: 图片文件大小限制（MB）
- `audio_file_size_limit`: 音频文件大小限制（MB）
- `video_file_size_limit`: 视频文件大小限制（MB）
- `workflow_file_upload_limit`: Workflow 文件上传限制

---

## 四、用户 ID 管理

### 4.1 实现方式 (`src/services/userService.ts`)

```9:17:src/services/userService.ts
export const getOrCreateUserId = (): string => {
  let userId = localStorage.getItem(USER_ID_KEY);
  if (!userId) {
    // 生成唯一用户 ID
    userId = `user-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    localStorage.setItem(USER_ID_KEY, userId);
  }
  return userId;
};
```

**关键点**:
- 用户 ID 存储在 `localStorage` 中，键名为 `agent_user_id`
- 首次访问时自动生成，格式：`user-{timestamp}-{random}`
- 确保文件上传和消息发送使用相同的 `user` 参数

**调用位置**:
- `src/App.tsx` - 应用初始化时调用
- `src/services/fileService.ts` - 文件上传时调用
- `src/components/ChatInput.tsx` - 发送消息时调用

---

## 五、API 调用流程

### 5.1 应用初始化流程

```
App.tsx (onMount)
  ├─> getOrCreateUserId()          // 初始化用户 ID
  └─> fetchParameters()              // 获取应用配置
      └─> GET /parameters
          └─> 存储到 appConfigStore
```

### 5.2 文件上传流程

```
FileUploadMenu.tsx (handleLocalUpload)
  ├─> uploadFile(file)
  │   └─> POST /files/upload
  │       ├─> FormData: { file, user }
  │       └─> 返回: { id: fileId }
  └─> addFileById(fileId, type)     // 存储到 fileStore
```

### 5.3 消息发送流程

```
ChatInput.tsx (handleSend)
  ├─> 构建 inputs 对象
  │   ├─> inputs[textVar] = content  // 文本输入
  │   └─> inputs[fileVar] = [...]    // 文件列表（如果有）
  ├─> getOrCreateUserId()            // 获取用户 ID
  └─> runWorkflowStreaming({ inputs, user, response_mode: 'streaming' })
      └─> POST /workflows/run
          ├─> 流式接收 SSE 事件
          │   ├─> text_chunk         // 实时更新消息
          │   ├─> node_finished      // 节点完成
          │   └─> workflow_finished  // Workflow 完成
          └─> 备用方案（如果没有结果）
              └─> GET /workflows/run/{workflow_run_id}
```

---

## 六、错误处理

### 6.1 统一错误处理模式

所有 API 调用都遵循相同的错误处理模式：

```typescript
if (!response.ok) {
  const error = await response.json().catch(() => ({ message: '默认错误消息' }));
  throw new Error(error.message || `HTTP ${response.status}`);
}
```

### 6.2 错误显示

- **Toast 提示**: 使用 `toastStore` 显示错误消息
- **控制台日志**: 开发环境下输出详细错误信息
- **用户友好**: 错误消息使用中文，避免暴露技术细节

---

## 七、技术特点

### 7.1 流式处理

- 使用 **ReadableStream API** 处理 SSE 流
- 使用 **TextDecoder** 解码字节流
- 使用 **缓冲区** 处理不完整的数据块
- 实时更新 UI，提升用户体验

### 7.2 结果提取策略

```15:53:src/services/workflowService.ts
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

**优先级策略**:
1. 优先查找：`result` > `output` > `text` > `answer` > `response` > `content`
2. 如果找不到，返回第一个非系统字段的值
3. 如果仍找不到，使用 GET API 作为备用方案

### 7.3 状态管理

- 使用 **SolidJS** 的响应式状态管理
- API 配置存储在 `appConfigStore`
- 文件列表存储在 `fileStore`
- 消息列表存储在 `chatStore`

---

## 八、环境变量配置

需要在 `.env` 文件中配置：

```bash
VITE_API_BASE_URL=http://192.168.12.153/v1
VITE_API_KEY=your_api_key_here
```

---

## 九、总结

### 9.1 API 端点汇总

| 方法 | 端点 | 功能 | 使用场景 |
|------|------|------|----------|
| GET | `/parameters` | 获取应用配置 | 应用初始化 |
| GET | `/info` | 获取应用信息 | 应用初始化（可选） |
| POST | `/files/upload` | 上传文件 | 用户上传本地文件 |
| POST | `/workflows/run` | 执行 Workflow（流式） | 用户发送消息 |
| POST | `/workflows/run` | 执行 Workflow（阻塞） | 备用方案（未使用） |
| GET | `/workflows/run/{id}` | 获取执行结果 | 流式模式备用方案 |

### 9.2 关键设计点

1. **统一认证**: 所有 API 使用 Bearer Token 认证
2. **用户一致性**: 文件上传和消息发送使用相同的 `user` 参数
3. **动态配置**: 根据 `/parameters` 返回的配置动态构建请求参数
4. **流式处理**: 使用 SSE 实现实时消息更新
5. **容错机制**: 多层级的结果提取策略，确保用户能看到结果
6. **类型安全**: 使用 TypeScript 定义完整的类型系统

