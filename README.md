## 项目简介

基于 SolidJS 开发的 Agent 工作流执行 UI 应用，提供文档评审 Agent 的交互界面。支持文件上传、流式响应展示、多 Agent 切换等功能。

### 核心功能

- **Agent 工作流执行**：支持流式（streaming）响应模式
- **文件上传管理**：支持多种文件类型（文档、图片、音频、视频等），支持本地文件上传和远程 URL
- **流式响应处理**：实时展示工作流执行过程中的文本输出（SSE）
- **多 Agent 支持**：可扩展的 Agent 配置系统
- **参数配置管理**：动态获取和配置应用参数
- **用户会话管理**：自动生成和管理用户 ID

## 技术栈

- **框架**：SolidJS 1.9.5
- **构建工具**：Vite 7.1.4
- **样式**：Tailwind CSS 4.1.18
- **开发工具**：Solid DevTools
- **语言**：TypeScript 5.7.2

## 项目结构

```
src/
├── components/          # UI 组件
│   ├── AgentSelector.tsx      # Agent 选择器
│   ├── ChatScreen.tsx         # 聊天界面
│   ├── ChatInput.tsx          # 输入组件
│   ├── FileUploadMenu.tsx     # 文件上传菜单
│   ├── MessageList.tsx        # 消息列表
│   ├── MessageItem.tsx         # 消息项
│   ├── MarkdownRenderer.tsx   # Markdown 渲染器
│   ├── WelcomeScreen.tsx      # 欢迎界面
│   └── Toast.tsx              # 提示组件
├── services/           # 业务逻辑服务
│   ├── workflowService.ts     # 工作流服务（流式/阻塞执行）
│   ├── fileService.ts         # 文件服务（上传/管理）
│   ├── userService.ts         # 用户服务（ID 管理）
│   ├── parameterService.ts    # 参数配置服务
│   └── config.ts              # API 配置
├── stores/             # 状态管理
│   ├── appStore.ts            # 应用状态
│   ├── chatStore.ts           # 聊天状态
│   ├── fileStore.ts           # 文件状态
│   ├── agentStore.ts          # Agent 状态
│   ├── appConfigStore.ts      # 应用配置状态
│   └── toastStore.ts          # 提示状态
├── types/              # 类型定义
│   ├── workflow.ts            # 工作流类型
│   ├── agent.ts               # Agent 类型
│   ├── message.ts             # 消息类型
│   └── parameter.ts           # 参数类型
├── config/             # 配置
│   └── agents.ts              # Agent 配置列表
└── constants/          # 常量定义
    ├── api.ts                 # API 常量
    ├── fileTypes.ts           # 文件类型常量
    └── limits.ts              # 限制常量
```

## 配置

在项目根目录创建 `.env` 文件，配置以下环境变量：

```env
# API 基础地址（可选，默认：http://localhost:2233/api）
VITE_API_BASE_URL=http://localhost:2233/api
```

**注意**：如果不配置 `VITE_API_BASE_URL`，将使用默认值 `http://localhost:2233/api`（后端代理服务地址）。

## 安装依赖

项目使用bun安装依赖：

```bash
bun insatll
```

## 开发

### 启动开发服务器

```bash
bun start
```

开发服务器将在 [http://localhost:3000](http://localhost:3000) 启动，支持热模块替换（HMR）。

### 构建生产版本

```bash
bun run build
```

构建产物将输出到 `dist` 文件夹，已针对生产环境进行优化和压缩。

### 预览生产构建

```bash
bun run serve
```

使用 Vite 预览构建后的应用。

## 部署

构建完成后，可以将 `dist` 文件夹部署到任何静态托管服务：

- Netlify
- Vercel
- GitHub Pages
- Surge
- 或其他静态文件服务器

## 开发说明

### 工作流执行

项目工作流执行模式：

 **流式模式（streaming）**：实时接收和展示工作流执行过程中的文本输出

### 文件上传

支持的文件传输方式：
- `local_file`：本地文件上传（需要先调用文件上传 API 获取 `upload_file_id`）
- `remote_url`：远程 URL（直接使用文件 URL）

### Agent 配置

在 `src/config/agents.ts` 中配置可用的 Agent 列表，每个 Agent 包含：
- `id`：唯一标识
- `title`：显示名称
- `description`：描述信息
- `icon`：图标名称

## 参考资源

- [SolidJS 文档](https://docs.solidjs.com/)
- [Tailwind 文档](https://tailwindcss.com/docs/installation/using-vite)
- [Bun 官网](https://bun.com/)
