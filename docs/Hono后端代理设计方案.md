# Hono 后端代理服务设计方案

## 一、项目概述

### 1.1 设计目标

- **安全性**：将 API_KEY 从前端移除，统一在后端管理
- **代理转发**：前端调用后端 API，后端转发到真实的后端服务
- **流式支持**：完整支持 SSE (Server-Sent Events) 流式响应
- **文件上传**：支持 multipart/form-data 文件上传代理
- **类型安全**：使用 TypeScript 保证类型安全

### 1.2 技术栈

- **框架**：Hono (基于 Web Standards)
- **运行时**：Node.js / Bun (推荐 Bun，性能更好)
- **语言**：TypeScript
- **部署**：支持 Node.js/Bun/Deno 环境

---

## 二、项目结构

```
backend/                          # Hono 后端服务
├── src/
│   ├── index.ts                # 入口文件
│   ├── config.ts               # 配置管理
│   ├── middleware/
│   │   ├── cors.ts             # CORS 中间件
│   │   ├── auth.ts             # 认证中间件（可选）
│   │   └── error.ts            # 错误处理中间件
│   ├── routes/
│   │   ├── parameters.ts       # 参数配置路由
│   │   ├── files.ts            # 文件上传路由
│   │   └── workflows.ts        # Workflow 执行路由
│   ├── utils/
│   │   ├── proxy.ts            # 代理工具函数
│   │   └── stream.ts          # 流式处理工具
│   └── types/
│       └── api.ts              # API 类型定义
├── package.json
├── tsconfig.json
└── .env                         # 环境变量配置
```

---

## 三、API 端点设计

### 3.1 API 路由映射

| 前端调用 | 后端代理路由 | 转发到真实 API | 方法 | 说明 |
|---------|------------|--------------|------|------|
| `/api/parameters` | `/api/parameters` | `/v1/parameters` | GET | 获取参数配置 |
| `/api/info` | `/api/info` | `/v1/info` | GET | 获取应用信息 |
| `/api/files/upload` | `/api/files/upload` | `/v1/files/upload` | POST | 文件上传 |
| `/api/workflows/run` | `/api/workflows/run` | `/v1/workflows/run` | POST | 执行 Workflow（流式） |
| `/api/workflows/run/:id` | `/api/workflows/run/:id` | `/v1/workflows/run/:id` | GET | 获取执行结果 |

### 3.2 API 详细设计

#### 3.2.1 GET `/api/parameters`

**功能**：获取应用参数配置

**请求**：
```http
GET /api/parameters
```

**响应**：
```json
{
  "user_input_form": [...],
  "file_upload": {...},
  "system_parameters": {...}
}
```

**实现逻辑**：
1. 接收前端请求
2. 添加 `Authorization: Bearer {API_KEY}` 头
3. 转发到 `{UPSTREAM_API}/v1/parameters`
4. 返回响应

---

#### 3.2.2 GET `/api/info`

**功能**：获取应用基本信息

**请求**：
```http
GET /api/info
```

**响应**：
```json
{
  "name": "...",
  "description": "...",
  "tags": [...],
  "mode": "...",
  "author_name": "..."
}
```

---

#### 3.2.3 POST `/api/files/upload`

**功能**：上传文件

**请求**：
```http
POST /api/files/upload
Content-Type: multipart/form-data

file: [File]
user: string
```

**响应**：
```json
{
  "id": "file_id_here",
  "extension": "pdf",
  "mime_type": "application/pdf",
  ...
}
```

**实现逻辑**：
1. 接收 multipart/form-data 请求
2. 提取 file 和 user 字段
3. 重新构建 FormData，转发到上游 API
4. 添加 `Authorization: Bearer {API_KEY}` 头
5. 返回文件 ID 等信息

**关键点**：
- 需要正确处理 multipart/form-data
- 保持文件流的完整性
- 不修改文件内容，仅转发

---

#### 3.2.4 POST `/api/workflows/run` (流式模式)

**功能**：执行 Workflow，流式返回结果

**请求**：
```http
POST /api/workflows/run
Content-Type: application/json

{
  "inputs": {...},
  "response_mode": "streaming",
  "user": "user_id",
  "trace_id": "optional"
}
```

**响应**：Server-Sent Events (SSE)
```
Content-Type: text/event-stream

data: {"event":"workflow_started",...}

data: {"event":"text_chunk","data":{"text":"..."}}

data: {"event":"workflow_finished",...}
```

**实现逻辑**：
1. 接收前端请求体
2. 添加 `Authorization: Bearer {API_KEY}` 头
3. 转发到上游 API，保持流式响应
4. 使用 ReadableStream 逐块转发 SSE 数据
5. 实时将上游的 SSE 事件转发给前端

**关键点**：
- 必须保持流式特性，不能缓冲整个响应
- 正确处理 SSE 格式（`data: ` 前缀，`\n\n` 分隔）
- 错误处理时也要保持 SSE 格式

---

#### 3.2.5 GET `/api/workflows/run/:id`

**功能**：获取 Workflow 执行结果

**请求**：
```http
GET /api/workflows/run/{workflow_run_id}
```

**响应**：
```json
{
  "id": "...",
  "workflow_id": "...",
  "status": "succeeded",
  "outputs": {...},
  "error": null,
  ...
}
```

---

## 四、API_KEY 管理方案

### 4.1 环境变量配置

**`.env` 文件**：
```env
# 上游 API 配置
UPSTREAM_API_BASE_URL=http://192.168.12.153/v1
UPSTREAM_API_KEY=your_api_key_here

# 后端服务配置
PORT=3001
NODE_ENV=production

# CORS 配置（可选）
CORS_ORIGIN=http://localhost:3000
```

### 4.2 配置加载

**`src/config.ts`**：
```typescript
export const config = {
  upstream: {
    baseUrl: process.env.UPSTREAM_API_BASE_URL || 'http://192.168.12.153/v1',
    apiKey: process.env.UPSTREAM_API_KEY || '',
  },
  server: {
    port: parseInt(process.env.PORT || '3001', 10),
    env: process.env.NODE_ENV || 'development',
  },
  cors: {
    origin: process.env.CORS_ORIGIN || '*',
  },
} as const;

// 验证必需配置
if (!config.upstream.apiKey) {
  throw new Error('UPSTREAM_API_KEY is required');
}
```

### 4.3 API_KEY 使用

**在代理请求中添加**：
```typescript
const headers = {
  'Authorization': `Bearer ${config.upstream.apiKey}`,
  'Content-Type': 'application/json',
};
```

### 4.4 安全建议

1. **环境变量**：API_KEY 仅存储在服务器环境变量中
2. **不记录日志**：避免在日志中输出 API_KEY
3. **密钥管理**：生产环境建议使用密钥管理服务（如 AWS Secrets Manager、Vault）
4. **访问控制**：可选择性添加前端认证（如 JWT、Session）

---

## 五、核心实现设计

### 5.1 代理工具函数

**`src/utils/proxy.ts`**：
```typescript
import { config } from '../config';

/**
 * 构建上游 API 请求头
 */
export function buildUpstreamHeaders(
  additionalHeaders?: Record<string, string>
): HeadersInit {
  return {
    'Authorization': `Bearer ${config.upstream.apiKey}`,
    'Content-Type': 'application/json',
    ...additionalHeaders,
  };
}

/**
 * 转发普通 HTTP 请求
 */
export async function proxyRequest(
  path: string,
  init: RequestInit
): Promise<Response> {
  const url = `${config.upstream.baseUrl}${path}`;
  const headers = buildUpstreamHeaders(
    init.headers as Record<string, string>
  );

  return fetch(url, {
    ...init,
    headers,
  });
}
```

### 5.2 流式响应处理

**`src/utils/stream.ts`**：
```typescript
/**
 * 转发 SSE 流式响应
 */
export async function proxyStreamResponse(
  path: string,
  init: RequestInit
): Promise<Response> {
  const url = `${config.upstream.baseUrl}${path}`;
  const headers = buildUpstreamHeaders(
    init.headers as Record<string, string>
  );

  // 发起上游请求
  const upstreamResponse = await fetch(url, {
    ...init,
    headers,
  });

  if (!upstreamResponse.ok) {
    return upstreamResponse;
  }

  if (!upstreamResponse.body) {
    throw new Error('Response body is null');
  }

  // 创建可读流
  const stream = new ReadableStream({
    async start(controller) {
      const reader = upstreamResponse.body!.getReader();
      const decoder = new TextDecoder();

      try {
        while (true) {
          const { done, value } = await reader.read();
          
          if (done) {
            controller.close();
            break;
          }

          // 直接转发数据块，保持 SSE 格式
          controller.enqueue(value);
        }
      } catch (error) {
        controller.error(error);
      } finally {
        reader.releaseLock();
      }
    },
  });

  // 返回流式响应
  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
    },
  });
}
```

### 5.3 文件上传处理

**`src/routes/files.ts`**：
```typescript
import { Hono } from 'hono';
import { proxyRequest } from '../utils/proxy';
import { config } from '../config';

const files = new Hono();

files.post('/upload', async (c) => {
  try {
    // 获取 FormData
    const formData = await c.req.formData();
    
    // 构建新的 FormData 用于转发
    const upstreamFormData = new FormData();
    
    // 复制所有字段
    for (const [key, value] of formData.entries()) {
      upstreamFormData.append(key, value);
    }

    // 转发到上游 API
    const response = await fetch(
      `${config.upstream.baseUrl}/files/upload`,
      {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${config.upstream.apiKey}`,
          // 不设置 Content-Type，让 fetch 自动处理 multipart/form-data
        },
        body: upstreamFormData,
      }
    );

    if (!response.ok) {
      const error = await response.json().catch(() => ({
        message: '文件上传失败',
      }));
      return c.json({ error: error.message || '文件上传失败' }, response.status);
    }

    const result = await response.json();
    return c.json(result);
  } catch (error) {
    console.error('文件上传错误:', error);
    return c.json(
      { error: error instanceof Error ? error.message : '文件上传失败' },
      500
    );
  }
});

export default files;
```

### 5.4 Workflow 流式路由

**`src/routes/workflows.ts`**：
```typescript
import { Hono } from 'hono';
import { proxyRequest, proxyStreamResponse } from '../utils/proxy';

const workflows = new Hono();

// 流式执行 Workflow
workflows.post('/run', async (c) => {
  try {
    const body = await c.req.json();
    
    // 检查是否为流式模式
    if (body.response_mode === 'streaming') {
      // 使用流式代理
      return await proxyStreamResponse('/workflows/run', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      });
    } else {
      // 阻塞模式
      const response = await proxyRequest('/workflows/run', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      });

      if (!response.ok) {
        const error = await response.json().catch(() => ({
          message: 'Workflow 执行失败',
        }));
        return c.json({ error: error.message || 'Workflow 执行失败' }, response.status);
      }

      const result = await response.json();
      return c.json(result);
    }
  } catch (error) {
    console.error('Workflow 执行错误:', error);
    return c.json(
      { error: error instanceof Error ? error.message : 'Workflow 执行失败' },
      500
    );
  }
});

// 获取执行结果
workflows.get('/run/:id', async (c) => {
  try {
    const id = c.req.param('id');
    const response = await proxyRequest(`/workflows/run/${id}`, {
      method: 'GET',
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({
        message: '获取结果失败',
      }));
      return c.json({ error: error.message || '获取结果失败' }, response.status);
    }

    const result = await response.json();
    return c.json(result);
  } catch (error) {
    console.error('获取结果错误:', error);
    return c.json(
      { error: error instanceof Error ? error.message : '获取结果失败' },
      500
    );
  }
});

export default workflows;
```

---

## 六、中间件设计

### 6.1 CORS 中间件

**`src/middleware/cors.ts`**：
```typescript
import { cors } from 'hono/cors';
import { config } from '../config';

export const corsMiddleware = cors({
  origin: config.cors.origin,
  allowMethods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowHeaders: ['Content-Type', 'Authorization'],
  exposeHeaders: ['Content-Length'],
  maxAge: 86400,
});
```

### 6.2 错误处理中间件

**`src/middleware/error.ts`**：
```typescript
import { Context } from 'hono';

export async function errorHandler(err: Error, c: Context) {
  console.error('请求错误:', err);
  
  return c.json(
    {
      error: err.message || '服务器内部错误',
      ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
    },
    500
  );
}
```

### 6.3 日志中间件（可选）

**`src/middleware/logger.ts`**：
```typescript
import { Context, Next } from 'hono';

export async function logger(c: Context, next: Next) {
  const start = Date.now();
  await next();
  const duration = Date.now() - start;
  
  console.log(
    `${c.req.method} ${c.req.path} - ${c.res.status} - ${duration}ms`
  );
}
```

---

## 七、主入口文件

**`src/index.ts`**：
```typescript
import { Hono } from 'hono';
import { corsMiddleware } from './middleware/cors';
import { logger } from './middleware/logger';
import { errorHandler } from './middleware/error';
import parameters from './routes/parameters';
import files from './routes/files';
import workflows from './routes/workflows';
import { config } from './config';

const app = new Hono();

// 全局中间件
app.use('*', corsMiddleware);
app.use('*', logger);

// 健康检查
app.get('/health', (c) => {
  return c.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// API 路由
app.route('/api/parameters', parameters);
app.route('/api/files', files);
app.route('/api/workflows', workflows);

// 错误处理
app.onError(errorHandler);

// 404 处理
app.notFound((c) => {
  return c.json({ error: 'Not Found' }, 404);
});

// 启动服务
const port = config.server.port;
console.log(`🚀 Server running on http://localhost:${port}`);

export default {
  port,
  fetch: app.fetch,
};
```

---

## 八、前端修改方案

### 8.1 修改 API 配置

**`src/services/config.ts`**：
```typescript
// 修改前
export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://192.168.12.153/v1';
export const API_KEY = import.meta.env.VITE_API_KEY || '';

// 修改后
export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3001/api';
// 移除 API_KEY，不再需要

export const getAuthHeaders = () => ({
  // 移除 Authorization 头，由后端添加
  'Content-Type': 'application/json',
});
```

### 8.2 环境变量配置

**前端 `.env`**：
```env
VITE_API_BASE_URL=http://localhost:3001/api
# 移除 VITE_API_KEY
```

**生产环境**：
```env
VITE_API_BASE_URL=https://your-backend-domain.com/api
```

---

## 九、部署方案

### 9.1 开发环境

**使用 Bun（推荐）**：
```bash
cd backend
bun install
bun run dev
```

**使用 Node.js**：
```bash
cd backend
npm install
npm run dev
```

### 9.2 生产环境

**使用 PM2（Node.js）**：
```bash
npm install -g pm2
pm2 start dist/index.js --name "solid-agent-api"
```

**使用 Bun**：
```bash
bun build src/index.ts --outdir dist --target bun
bun dist/index.js
```

**Docker 部署**：
```dockerfile
FROM oven/bun:latest

WORKDIR /app

COPY package.json bun.lockb ./
RUN bun install --production

COPY . .

EXPOSE 3001

CMD ["bun", "run", "src/index.ts"]
```

### 9.3 环境变量管理

**生产环境**：
- 使用 `.env` 文件（不提交到 Git）
- 或使用容器环境变量
- 或使用密钥管理服务

---

## 十、测试方案

### 10.1 单元测试

测试各个路由和工具函数：
```typescript
// tests/routes/workflows.test.ts
import { testClient } from 'hono/testing';
import app from '../src/index';

test('GET /api/workflows/run/:id', async () => {
  const res = await testClient(app).api.workflows['run/:id'].$get({
    param: { id: 'test-id' },
  });
  expect(res.status).toBe(200);
});
```

### 10.2 集成测试

测试完整的代理流程：
```typescript
// tests/integration/proxy.test.ts
test('文件上传代理', async () => {
  const formData = new FormData();
  formData.append('file', new Blob(['test']), 'test.txt');
  formData.append('user', 'test-user');

  const res = await fetch('http://localhost:3001/api/files/upload', {
    method: 'POST',
    body: formData,
  });

  expect(res.ok).toBe(true);
});
```

---

## 十一、性能优化

### 11.1 连接池

使用 HTTP 连接池复用连接：
```typescript
import { Agent } from 'undici';

const agent = new Agent({
  connections: 100,
  pipelining: 10,
});
```

### 11.2 流式优化

- 使用流式处理，不缓冲整个响应
- 及时释放资源
- 处理背压（backpressure）

### 11.3 缓存策略

对于 `/api/parameters` 和 `/api/info`，可以添加缓存：
```typescript
import { cache } from 'hono/cache';

app.use('/api/parameters', cache({
  cacheName: 'parameters',
  cacheControl: 'max-age=300', // 5 分钟
}));
```

---

## 十二、监控和日志

### 12.1 日志记录

- 请求日志（方法、路径、状态码、耗时）
- 错误日志（详细错误信息）
- 流式请求特殊标记

### 12.2 监控指标

- 请求数量
- 响应时间
- 错误率
- 流式连接数

---

## 十三、安全加固

### 13.1 请求验证

- 验证请求体格式
- 限制文件大小
- 验证文件类型

### 13.2 速率限制

```typescript
import { rateLimiter } from 'hono-rate-limiter';

app.use('/api/*', rateLimiter({
  windowMs: 15 * 60 * 1000, // 15 分钟
  max: 100, // 最多 100 次请求
}));
```

### 13.3 API 认证（可选）

如果需要保护后端 API：
```typescript
// 添加简单的 API Key 验证
app.use('/api/*', async (c, next) => {
  const apiKey = c.req.header('X-API-Key');
  if (apiKey !== process.env.FRONTEND_API_KEY) {
    return c.json({ error: 'Unauthorized' }, 401);
  }
  await next();
});
```

---

## 十四、总结

### 14.1 关键设计点

1. **API_KEY 安全**：完全从前端移除，仅在后端使用
2. **流式支持**：完整支持 SSE 流式响应转发
3. **文件上传**：正确处理 multipart/form-data
4. **类型安全**：使用 TypeScript 保证类型安全
5. **错误处理**：统一的错误处理机制

### 14.2 实施步骤

1. 创建后端项目结构
2. 实现核心代理功能
3. 实现流式响应处理
4. 实现文件上传处理
5. 修改前端配置
6. 测试验证
7. 部署上线

### 14.3 后续优化

- 添加请求缓存
- 实现速率限制
- 添加监控和日志
- 优化性能
- 添加单元测试和集成测试

