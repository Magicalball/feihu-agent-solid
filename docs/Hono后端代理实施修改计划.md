# Hono 后端代理服务实施修改计划

## 一、项目现状分析

### 1.1 当前架构

**前端项目结构**：
```
solid-agent/
├── src/
│   ├── services/
│   │   ├── config.ts              # API 配置（包含 API_KEY）
│   │   ├── parameterService.ts    # 参数配置服务
│   │   ├── fileService.ts         # 文件上传服务
│   │   ├── workflowService.ts     # Workflow 执行服务
│   │   └── userService.ts         # 用户 ID 管理
│   └── ...
├── package.json
└── vite.config.ts
```

**当前 API 调用方式**：
- 所有 API 调用直接指向 `http://192.168.12.153/v1`
- API_KEY 通过环境变量 `VITE_API_KEY` 配置在前端
- 所有请求都携带 `Authorization: Bearer {API_KEY}` 头

### 1.2 需要改造的 API 端点

| 服务文件 | API 端点 | 当前调用方式 | 改造后 |
|---------|---------|------------|--------|
| `parameterService.ts` | `/parameters` | 直接调用上游 API | 调用后端代理 `/api/parameters` |
| `parameterService.ts` | `/info` | 直接调用上游 API | 调用后端代理 `/api/info` |
| `fileService.ts` | `/files/upload` | 直接调用上游 API | 调用后端代理 `/api/files/upload` |
| `workflowService.ts` | `/workflows/run` | 直接调用上游 API（流式） | 调用后端代理 `/api/workflows/run` |
| `workflowService.ts` | `/workflows/run/:id` | 直接调用上游 API | 调用后端代理 `/api/workflows/run/:id` |

### 1.3 安全风险

- ❌ API_KEY 暴露在前端代码中
- ❌ 环境变量可能被泄露
- ❌ 无法控制 API 调用频率
- ❌ 无法添加额外的安全验证

---

## 二、改造目标

### 2.1 架构变更

**改造前**：
```
前端 (SolidJS) 
  └─> 直接调用 → 上游 API (http://192.168.12.153/v1)
      [携带 API_KEY]
```

**改造后**：
```
前端 (SolidJS) 
  └─> 后端代理 (Hono) → 上游 API (http://192.168.12.153/v1)
      [不携带 API_KEY]    [后端添加 API_KEY]
```

### 2.2 改造目标

1. ✅ **安全性**：API_KEY 完全从前端移除，仅在后端使用
2. ✅ **透明代理**：前端调用方式基本不变，仅修改 API 地址
3. ✅ **流式支持**：完整支持 SSE 流式响应转发
4. ✅ **文件上传**：正确处理 multipart/form-data 代理
5. ✅ **向后兼容**：不影响现有业务逻辑

---

## 三、文件修改清单

### 3.1 前端文件修改

#### 3.1.1 必须修改的文件

| 文件路径 | 修改内容 | 优先级 |
|---------|---------|--------|
| `src/services/config.ts` | 移除 API_KEY，修改 API_BASE_URL 指向后端代理，移除 Authorization 头 | 🔴 必须 |
| `src/services/parameterService.ts` | 无需修改（使用 config.ts 的配置） | ✅ 无需 |
| `src/services/fileService.ts` | 移除 Authorization 头设置 | 🟡 建议 |
| `src/services/workflowService.ts` | 无需修改（使用 config.ts 的配置） | ✅ 无需 |

#### 3.1.2 详细修改说明

**文件：`src/services/config.ts`**

**修改前**：
```typescript
export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://192.168.12.153/v1';
export const API_KEY = import.meta.env.VITE_API_KEY || '';

export const getAuthHeaders = () => ({
  'Authorization': `Bearer ${API_KEY}`,
  'Content-Type': 'application/json',
});
```

**修改后**：
```typescript
// 指向后端代理服务
export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3001/api';
// 移除 API_KEY，不再需要

export const getAuthHeaders = () => ({
  // 移除 Authorization 头，由后端代理添加
  'Content-Type': 'application/json',
});
```

**文件：`src/services/fileService.ts`**

**修改位置**：第 43-48 行

**修改前**：
```typescript
const response = await fetch(`${API_BASE_URL}/files/upload`, {
  method: 'POST',
  headers: {
    'Authorization': getAuthHeaders().Authorization,
    // 注意：multipart/form-data 不需要手动设置 Content-Type，浏览器会自动设置
  },
  body: formData,
});
```

**修改后**：
```typescript
const response = await fetch(`${API_BASE_URL}/files/upload`, {
  method: 'POST',
  headers: {
    // 移除 Authorization 头，由后端代理添加
    // 注意：multipart/form-data 不需要手动设置 Content-Type，浏览器会自动设置
  },
  body: formData,
});
```

### 3.2 环境变量修改

#### 3.2.1 前端环境变量

**文件：`.env`（如果存在）或 `.env.local`**

**修改前**：
```env
VITE_API_BASE_URL=http://192.168.12.153/v1
VITE_API_KEY=your_api_key_here
```

**修改后**：
```env
# 指向后端代理服务
VITE_API_BASE_URL=http://localhost:3001/api
# 移除 VITE_API_KEY，不再需要
```

**生产环境**：
```env
VITE_API_BASE_URL=https://your-backend-domain.com/api
```

#### 3.2.2 新增后端环境变量

**文件：`backend/.env`**（新建）

```env
# 上游 API 配置
UPSTREAM_API_BASE_URL=http://192.168.12.153/v1
UPSTREAM_API_KEY=your_api_key_here

# 后端服务配置
PORT=3001
NODE_ENV=development

# CORS 配置
CORS_ORIGIN=http://localhost:3000
```

### 3.3 新增后端文件清单

#### 3.3.1 项目结构文件

| 文件路径 | 说明 | 优先级 |
|---------|------|--------|
| `backend/package.json` | 后端项目依赖配置 | 🔴 必须 |
| `backend/tsconfig.json` | TypeScript 配置 | 🔴 必须 |
| `backend/.env` | 环境变量配置 | 🔴 必须 |
| `backend/.gitignore` | Git 忽略文件 | 🟡 建议 |
| `backend/README.md` | 后端项目说明 | 🟢 可选 |

#### 3.3.2 源代码文件

| 文件路径 | 说明 | 优先级 |
|---------|------|--------|
| `backend/src/index.ts` | 主入口文件 | 🔴 必须 |
| `backend/src/config.ts` | 配置管理 | 🔴 必须 |
| `backend/src/middleware/cors.ts` | CORS 中间件 | 🔴 必须 |
| `backend/src/middleware/error.ts` | 错误处理中间件 | 🔴 必须 |
| `backend/src/middleware/logger.ts` | 日志中间件 | 🟡 建议 |
| `backend/src/middleware/auth.ts` | 认证中间件（可选） | 🟢 可选 |
| `backend/src/routes/parameters.ts` | 参数配置路由 | 🔴 必须 |
| `backend/src/routes/files.ts` | 文件上传路由 | 🔴 必须 |
| `backend/src/routes/workflows.ts` | Workflow 执行路由 | 🔴 必须 |
| `backend/src/utils/proxy.ts` | 代理工具函数 | 🔴 必须 |
| `backend/src/utils/stream.ts` | 流式处理工具 | 🔴 必须 |
| `backend/src/types/api.ts` | API 类型定义 | 🟡 建议 |

---

## 四、实施步骤

### 阶段一：后端项目初始化（预计 30 分钟）

#### 步骤 1.1：创建后端项目目录结构

```bash
# 在项目根目录下创建 backend 目录
mkdir backend
cd backend
mkdir -p src/{middleware,routes,utils,types}
```

#### 步骤 1.2：初始化后端项目

**使用 Bun（推荐）**：
```bash
cd backend
bun init -y
```

**或使用 Node.js**：
```bash
cd backend
npm init -y
```

#### 步骤 1.3：安装依赖

**使用 Bun**：
```bash
bun add hono
bun add -d typescript @types/node
```

**或使用 Node.js**：
```bash
npm install hono
npm install -D typescript @types/node
```

#### 步骤 1.4：创建配置文件

1. 创建 `backend/tsconfig.json`
2. 创建 `backend/.env`（参考 3.2.2）
3. 创建 `backend/.gitignore`

### 阶段二：实现后端核心功能（预计 2-3 小时）

#### 步骤 2.1：实现配置管理

1. 创建 `backend/src/config.ts`
   - 加载环境变量
   - 验证必需配置
   - 导出配置对象

#### 步骤 2.2：实现工具函数

1. 创建 `backend/src/utils/proxy.ts`
   - `buildUpstreamHeaders()` - 构建上游请求头
   - `proxyRequest()` - 转发普通 HTTP 请求

2. 创建 `backend/src/utils/stream.ts`
   - `proxyStreamResponse()` - 转发 SSE 流式响应

#### 步骤 2.3：实现中间件

1. 创建 `backend/src/middleware/cors.ts`
   - 配置 CORS 策略

2. 创建 `backend/src/middleware/error.ts`
   - 统一错误处理

3. 创建 `backend/src/middleware/logger.ts`（可选）
   - 请求日志记录

#### 步骤 2.4：实现路由

1. 创建 `backend/src/routes/parameters.ts`
   - `GET /api/parameters` - 获取参数配置
   - `GET /api/info` - 获取应用信息

2. 创建 `backend/src/routes/files.ts`
   - `POST /api/files/upload` - 文件上传

3. 创建 `backend/src/routes/workflows.ts`
   - `POST /api/workflows/run` - 执行 Workflow（流式/阻塞）
   - `GET /api/workflows/run/:id` - 获取执行结果

#### 步骤 2.5：实现主入口文件

1. 创建 `backend/src/index.ts`
   - 初始化 Hono 应用
   - 注册中间件
   - 注册路由
   - 启动服务

### 阶段三：修改前端代码（预计 30 分钟）

#### 步骤 3.1：修改 API 配置

1. 修改 `src/services/config.ts`
   - 移除 `API_KEY`
   - 修改 `API_BASE_URL` 指向后端代理
   - 修改 `getAuthHeaders()` 移除 Authorization 头

#### 步骤 3.2：修改文件上传服务

1. 修改 `src/services/fileService.ts`
   - 移除 Authorization 头设置

#### 步骤 3.3：更新环境变量

1. 修改或创建 `.env` 文件
   - 更新 `VITE_API_BASE_URL`
   - 移除 `VITE_API_KEY`

### 阶段四：测试验证（预计 1-2 小时）

#### 步骤 4.1：启动后端服务

```bash
cd backend
# 使用 Bun
bun run dev

# 或使用 Node.js
npm run dev
```

#### 步骤 4.2：测试后端 API

1. **健康检查**
   ```bash
   curl http://localhost:3001/health
   ```

2. **测试参数配置接口**
   ```bash
   curl http://localhost:3001/api/parameters
   ```

3. **测试文件上传接口**
   ```bash
   curl -X POST http://localhost:3001/api/files/upload \
     -F "file=@test.pdf" \
     -F "user=test-user"
   ```

4. **测试 Workflow 执行接口（流式）**
   ```bash
   curl -X POST http://localhost:3001/api/workflows/run \
     -H "Content-Type: application/json" \
     -d '{"inputs":{},"response_mode":"streaming","user":"test-user"}'
   ```

#### 步骤 4.3：启动前端并测试

1. 启动前端开发服务器
   ```bash
   npm run dev
   ```

2. 测试功能点：
   - ✅ 应用初始化（获取参数配置）
   - ✅ 文件上传功能
   - ✅ 发送消息（Workflow 流式执行）
   - ✅ 流式响应显示
   - ✅ 错误处理

#### 步骤 4.4：验证安全性

1. ✅ 检查前端代码中是否还有 API_KEY
2. ✅ 检查网络请求中是否包含 Authorization 头（应该没有）
3. ✅ 检查后端日志中是否正确添加了 Authorization 头

### 阶段五：部署准备（预计 1 小时）

#### 步骤 5.1：构建配置

1. 更新 `backend/package.json` 添加构建脚本
2. 配置生产环境变量

#### 步骤 5.2：文档更新

1. 更新项目 README
2. 添加部署文档
3. 更新环境变量说明

---

## 五、关键实现细节

### 5.1 流式响应处理

**关键点**：
- 必须使用 `ReadableStream` 逐块转发，不能缓冲整个响应
- 保持 SSE 格式（`data: ` 前缀，`\n\n` 分隔）
- 正确处理错误情况

**实现位置**：`backend/src/utils/stream.ts`

### 5.2 文件上传处理

**关键点**：
- 正确处理 `multipart/form-data`
- 保持文件流完整性
- 不修改文件内容，仅转发

**实现位置**：`backend/src/routes/files.ts`

### 5.3 API_KEY 安全

**关键点**：
- API_KEY 仅存储在服务器环境变量中
- 不在日志中输出 API_KEY
- 前端完全不接触 API_KEY

**实现位置**：`backend/src/config.ts`、`backend/.env`

---

## 六、测试计划

### 6.1 单元测试（可选）

**测试文件**：
- `backend/tests/utils/proxy.test.ts` - 测试代理工具函数
- `backend/tests/utils/stream.test.ts` - 测试流式处理
- `backend/tests/routes/*.test.ts` - 测试各个路由

### 6.2 集成测试

**测试场景**：
1. 完整的前端到后端到上游 API 的请求流程
2. 流式响应的完整性
3. 文件上传的完整性
4. 错误处理机制

### 6.3 手动测试清单

- [ ] 应用初始化成功
- [ ] 参数配置获取正常
- [ ] 文件上传功能正常
- [ ] Workflow 流式执行正常
- [ ] 流式响应实时显示
- [ ] 错误信息正确显示
- [ ] 网络请求中不包含 API_KEY
- [ ] 后端日志正常

---

## 七、回滚方案

### 7.1 如果后端服务不可用

**临时方案**：
1. 恢复 `src/services/config.ts` 到原始状态
2. 恢复 `.env` 文件中的 `VITE_API_KEY`
3. 前端直接调用上游 API

### 7.2 代码回滚

**Git 回滚**：
```bash
# 查看修改
git status

# 回滚前端修改
git checkout src/services/config.ts
git checkout src/services/fileService.ts

# 删除后端目录（如果已提交）
git rm -r backend
```

---

## 八、风险评估

### 8.1 技术风险

| 风险 | 影响 | 应对措施 |
|------|------|---------|
| 流式响应转发失败 | 高 | 充分测试，添加错误处理 |
| 文件上传代理失败 | 高 | 测试各种文件类型和大小 |
| 后端服务崩溃 | 中 | 添加健康检查，监控告警 |
| 性能问题 | 中 | 使用连接池，优化流式处理 |

### 8.2 业务风险

| 风险 | 影响 | 应对措施 |
|------|------|---------|
| 服务中断 | 高 | 准备回滚方案，灰度发布 |
| API 调用失败 | 高 | 添加重试机制，错误提示 |
| 数据丢失 | 低 | 文件上传使用流式，不缓冲 |

---

## 九、时间估算

| 阶段 | 预计时间 | 说明 |
|------|---------|------|
| 阶段一：后端项目初始化 | 30 分钟 | 创建项目结构，安装依赖 |
| 阶段二：实现后端核心功能 | 2-3 小时 | 实现所有路由和工具函数 |
| 阶段三：修改前端代码 | 30 分钟 | 修改配置和文件上传服务 |
| 阶段四：测试验证 | 1-2 小时 | 功能测试和安全性验证 |
| 阶段五：部署准备 | 1 小时 | 构建配置和文档更新 |
| **总计** | **5-7 小时** | 不含测试和优化时间 |

---

## 十、后续优化建议

### 10.1 性能优化

- [ ] 添加 HTTP 连接池
- [ ] 实现请求缓存（parameters、info）
- [ ] 优化流式处理性能

### 10.2 安全加固

- [ ] 添加速率限制
- [ ] 实现 API 认证（前端到后端）
- [ ] 添加请求验证

### 10.3 监控和日志

- [ ] 添加请求日志
- [ ] 实现监控指标
- [ ] 添加错误告警

### 10.4 测试覆盖

- [ ] 添加单元测试
- [ ] 添加集成测试
- [ ] 添加 E2E 测试

---

## 十一、检查清单

### 11.1 开发前检查

- [ ] 已阅读并理解设计方案文档
- [ ] 已准备后端开发环境（Bun/Node.js）
- [ ] 已获取上游 API 的 API_KEY
- [ ] 已备份当前代码（Git commit）

### 11.2 开发中检查

- [ ] 后端服务可以正常启动
- [ ] 所有路由已实现
- [ ] 流式响应处理正确
- [ ] 文件上传代理正常
- [ ] 前端配置已修改

### 11.3 测试检查

- [ ] 所有 API 端点测试通过
- [ ] 流式响应完整且实时
- [ ] 文件上传功能正常
- [ ] 前端功能正常
- [ ] 安全性验证通过

### 11.4 部署前检查

- [ ] 生产环境变量已配置
- [ ] 后端服务构建成功
- [ ] 文档已更新
- [ ] 回滚方案已准备

---

## 十二、参考资料

1. **设计方案文档**：`docs/Hono后端代理设计方案.md`
2. **API 调用分析**：`docs/API调用实现分析.md`
3. **Hono 官方文档**：https://hono.dev/
4. **当前项目代码**：`src/services/*.ts`

---

## 十三、注意事项

1. **API_KEY 安全**：
   - 绝对不要将 API_KEY 提交到 Git
   - 使用 `.env` 文件并添加到 `.gitignore`
   - 生产环境使用密钥管理服务

2. **流式响应**：
   - 必须保持流式特性，不能缓冲
   - 测试时要验证实时性
   - 注意处理连接中断情况

3. **文件上传**：
   - 测试各种文件类型
   - 测试大文件上传
   - 验证文件完整性

4. **错误处理**：
   - 统一错误格式
   - 提供友好的错误提示
   - 记录详细错误日志

5. **向后兼容**：
   - 保持前端 API 调用方式不变
   - 仅修改配置和地址
   - 不影响现有业务逻辑

---

**文档版本**：v1.0  
**创建日期**：2025-02-04  
**最后更新**：2025-02-04

