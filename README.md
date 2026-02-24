## 项目简介

基于 SolidJS 开发的 Agent 工作流执行 UI 应用，以 workflow 执行与会话管理为核心。支持多会话（新建/切换/重命名/删除）、多 Agent 选择、文件上传、流式响应与深度思考展示，提供游客模式（本地存储）与登录模式。

### 核心功能

- **会话管理**：多会话列表、新建/切换/重命名/删除；当前会话消息与 Agent 选择持久化（游客模式为 localStorage）
- **Agent 工作流执行**：流式（streaming）响应、实时 SSE 文本与节点事件处理
- **Agent 选择**：侧边栏展示当前 Agent，弹窗选择功能（文档评审、Agent 模式等）
- **文件上传**：本地文件上传与远程 URL，支持文档/图片/音频/视频等；与 workflow 参数配置联动
- **消息与展示**：Markdown 渲染、深度思考块（可展开/收起）、edit 块解析与展示
- **用户与认证**：游客模式（本地用户 ID）、登录/登出、Token 与用户信息持久化

## 技术栈

- **框架**：SolidJS 1.9.5
- **构建工具**：Vite 7.1.4
- **样式**：Tailwind CSS 4.1.18
- **图标**：solid-icons
- **开发工具**：Solid DevTools
- **语言**：TypeScript 5.7.2

## 项目结构

```
src/
├── components/           # UI 组件
│   ├── ChatScreen.tsx    # 主聊天界面（消息区 + 输入 + Agent 弹窗）
│   ├── SessionSidebar.tsx # 侧边栏（会话列表、新建会话、Agent 展示、用户信息）
│   ├── ChatInput.tsx     # 输入区（文件展示、选择 Agent/输入框、发送/取消）
│   ├── MessageList.tsx   # 消息列表（滚动、流式自动滚到底部）
│   ├── MessageItem.tsx   # 单条消息（用户/助手、Markdown、复制）
│   ├── MarkdownRenderer.tsx # Markdown + 深度思考块 + edit 块
│   ├── EditBlock.tsx     # 编辑块展示
│   ├── FileUploadMenu.tsx   # 文件上传菜单
│   ├── WelcomeScreen.tsx # 欢迎页（首次进入）
│   ├── LoginPage.tsx     # 登录页
│   ├── HistoryConfirmModal.tsx # 历史确认弹窗（兼容用）
│   └── Toast.tsx         # 全局提示
├── services/             # 业务逻辑与接口
│   ├── workflowService.ts  # 工作流执行（流式/阻塞）、inputs 构建、<think> 解析
│   ├── sessionService.ts  # 会话本地存储（CRUD、消息读写）
│   ├── fileService.ts     # 文件上传
│   ├── parameterService.ts # Agent 参数配置拉取
│   ├── userService.ts     # 用户 ID（游客）
│   ├── authService.ts     # 登录/登出/Token/校验
│   ├── config.ts          # API 基础地址与鉴权头
│   ├── request.ts         # 请求封装
│   └── chatService.ts     # 聊天相关接口（若需）
├── stores/               # 状态管理（Solid signals/store）
│   ├── sessionStore.ts   # 会话列表、当前会话、切换/创建/删除/重命名、初始化
│   ├── chatStore.ts      # 当前会话消息、流式占位与追加、上下文截断
│   ├── agentStore.ts     # 当前选中 Agent
│   ├── appConfigStore.ts # 应用参数配置（文本/文件变量等）
│   ├── fileStore.ts      # 已选文件、上传中状态
│   ├── appStore.ts       # 页面路由、用户 profile、登录弹窗
│   └── toastStore.ts     # 全局 Toast
├── config/
│   └── agents.ts         # Agent 列表（id、title、description、icon、apiPath）
├── types/                # 类型定义
│   ├── workflow.ts
│   ├── agent.ts
│   ├── message.ts
│   ├── session.ts
│   ├── parameter.ts
│   └── auth.ts
├── constants/            # 常量
│   ├── api.ts
│   ├── storage.ts        # 存储键名、版本
│   ├── limits.ts         # 输入长度、上下文条数等
│   └── fileTypes.ts
└── utils/
    └── editParser.ts     # edit 块解析（占位符与块提取）
```

## 配置

在项目根目录创建 `.env` 文件：

```env
# API 基础地址（可选，默认：http://localhost:2233/api）
VITE_API_BASE_URL=http://localhost:2233/api
```

未配置时使用默认值 `http://localhost:2233/api`（需与后端代理一致）。

## 安装与运行

依赖使用 bun 管理：

```bash
bun install
```

### 开发

```bash
bun start
```

开发服务器默认 [http://localhost:3000](http://localhost:3000)，支持 HMR。

### 构建与预览

```bash
bun run build
bun run serve
```

产物在 `dist/`，可部署到任意静态托管（Netlify、Vercel、GitHub Pages 等）。

## 开发说明

### 会话与 Agent

- **会话**：以会话为单位管理对话；消息与当前选中的 Agent 随会话保存（游客模式存 localStorage）。
- **Agent**：在 `src/config/agents.ts` 配置，字段包括 `id`、`title`、`description`、`icon`（Solid 组件，如 solid-icons）、`apiPath`。侧边栏展示当前 Agent，无选中时输入区为「点击我选择功能」，点击后弹窗选择。

### 工作流执行

- **流式模式**：`workflowService.runWorkflowStreaming` 发起请求并消费 SSE，处理 `text_chunk`、`node_started`、`node_finished`、`workflow_finished` 等事件；文本支持 `<think>` 标签解析为深度思考块。
- **输入构建**：`buildWorkflowInputs` 根据当前 Agent 参数配置（文本变量、文件变量）组装 `inputs`，由 ChatInput 在发送时调用。

### 文件上传

- 传输方式：`local_file`（先上传拿 `upload_file_id`）、`remote_url`。
- 文件变量与类型限制由 `parameterService` / `appConfigStore` 与后端参数配置决定。

### 规范

项目遵循 `rules/` 下 Solid 规则（核心原则、状态、副作用、组件、样式与动效），例如：逻辑下沉到 stores/services、组件声明式渲染、条件用 `<Show>`/列表用 `<For>`、流式追加用 `produce` 等。

## 参考资源

- [SolidJS 文档](https://docs.solidjs.com/)
- [Tailwind 文档](https://tailwindcss.com/docs/installation/using-vite)
- [Bun 官网](https://bun.com/)
