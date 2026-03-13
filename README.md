## 项目简介

基于 SolidJS 开发的 Agent 工作流执行 UI 应用，以 workflow 执行与会话管理为核心。支持多会话（新建/切换/重命名/删除）、多 Agent 选择、文件上传、流式响应与深度思考展示，提供游客模式（本地存储）与登录模式。

### 核心功能

- **会话管理**：多会话列表、新建/切换/重命名/删除；当前会话消息与 Agent 选择持久化（游客模式为 localStorage）
- **Agent 工作流执行**：流式（streaming）响应、实时 SSE 文本与节点事件处理
- **Agent 选择**：侧边栏展示当前 Agent，弹窗选择功能（文档评审、Agent 模式等）
- **文件上传**：本地文件上传与远程 URL，支持文档/图片/音频/视频等；与 workflow 参数配置联动
- **消息与展示**：Markdown 渲染、深度思考块（可展开/收起）、edit 块解析与展示
- **会话分享**：生成分享链接、分享页只读查看（`/s/:token`），支持编辑块决策与红/绿颜色、整体 Markdown 渲染（见 [docs/share-final-render-plan.md](docs/share-final-render-plan.md)）
- **管理后台**：`/admin` 入口、文档管理、上传配置等（需登录且具备后台权限）
- **设置与账号**：设置面板/抽屉、账号信息、关于与更新说明
- **知识库/文档**：文档检索视图、标签与知识库相关能力
- **用户与认证**：游客模式（本地用户 ID）、登录/登出、Token 与用户信息持久化；支持企业微信授权登录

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
│   ├── ShareViewPage.tsx # 分享页（只读查看 /s/:token）
│   ├── ShareDialog.tsx   # 创建分享弹窗
│   ├── DocumentSearchView.tsx # 文档检索视图
│   ├── AdminDashboardPage.tsx # 管理后台页
│   ├── GlobalNoticeModal.tsx  # 全局公告弹窗
│   ├── DateTimeDisplay.tsx    # 日期时间展示
│   ├── SettingsSheet.tsx # 设置面板
│   ├── SettingsDrawer.tsx    # 设置抽屉
│   ├── SettingsPanel.tsx # 设置面板容器
│   ├── SettingsContent.tsx   # 设置内容
│   ├── WelcomeScreen.tsx # 欢迎页（首次进入）
│   ├── LoginPage.tsx     # 登录页
│   ├── HistoryConfirmModal.tsx # 历史确认弹窗（兼容用）
│   ├── Toast.tsx         # 全局提示
│   ├── admin/            # 管理后台子组件
│   │   ├── AdminDocumentsSection.tsx
│   │   └── UploadConfigModal.tsx
│   ├── settings/         # 设置子组件
│   │   ├── AboutSection.tsx
│   │   └── AccountSection.tsx
│   └── ui/
│       └── Select.tsx
├── services/             # 业务逻辑与接口
│   ├── workflowService.ts  # 工作流执行（流式/阻塞）、inputs 构建、<think> 解析
│   ├── sessionService.ts  # 会话本地存储（CRUD、消息读写）
│   ├── fileService.ts     # 文件上传
│   ├── parameterService.ts # Agent 参数配置拉取
│   ├── userService.ts     # 用户 ID（游客）
│   ├── authService.ts     # 登录/登出/Token/校验
│   ├── shareService.ts    # 分享 API（创建/拉取公开分享）
│   ├── navigation.ts      # 路径与分享 token 解析（isSharePath、getShareTokenFromPath）
│   ├── adminAccess.ts    # 管理后台权限校验
│   ├── knowledgeService.ts # 知识库接口
│   ├── tagService.ts     # 标签接口
│   ├── conversationService.ts # 会话相关接口
│   ├── chatService.ts    # 聊天相关接口
│   ├── config.ts          # API 基础地址与鉴权头
│   └── request.ts         # 请求封装
├── stores/               # 状态管理（Solid signals/store）
│   ├── sessionStore.ts   # 会话列表、当前会话、切换/创建/删除/重命名、初始化
│   ├── chatStore.ts      # 当前会话消息、流式占位与追加、上下文截断
│   ├── agentStore.ts     # 当前选中 Agent
│   ├── appConfigStore.ts # 应用参数配置（文本/文件变量等）
│   ├── fileStore.ts      # 已选文件、上传中状态
│   ├── appStore.ts       # 页面路由、用户 profile、登录弹窗
│   ├── shareStore.ts     # 分享创建与状态
│   ├── editBlockStore.ts # 编辑块决策（每条消息的修改前/修改后选择）
│   ├── globalNoticeStore.ts # 全局公告
│   └── toastStore.ts     # 全局 Toast
├── config/
│   ├── index.ts          # 统一导出
│   └── agents.ts         # Agent 列表（id、title、description、icon、apiPath）
├── types/                # 类型定义
│   ├── workflow.ts
│   ├── agent.ts
│   ├── message.ts
│   ├── session.ts
│   ├── parameter.ts
│   ├── auth.ts
│   ├── share.ts
│   ├── knowledge.ts
│   └── knowledgeTag.ts
├── constants/            # 常量
│   ├── api.ts
│   ├── index.ts
│   ├── storage.ts        # 存储键名、版本
│   ├── limits.ts         # 输入长度、上下文条数等
│   ├── fileTypes.ts
│   ├── globalNotice.ts   # 全局公告配置
│   ├── changelog.ts      # 更新说明
│   └── copy.ts           # 文案常量
└── utils/
    ├── editParser.ts     # edit 块解析（占位符与块提取）
    ├── shareContentResolver.ts # 分享快照解析、带颜色标记内容构建（getEditDecisionsForMessage、buildResolvedContentWithColorMarkers）
    └── wechatWork.ts     # 企业微信 URL/code 处理
```

## 配置

在项目根目录创建 `.env` 文件：

```env
# API 基础地址（可选，默认：http://localhost:2233/api）
VITE_API_BASE_URL=http://localhost:2233/api

# 分享页前端基地址（可选，生成分享链接时使用）
VITE_SHARE_WEB_BASE_URL=https://your-domain.com
```

未配置时 `VITE_API_BASE_URL` 使用默认值 `http://localhost:2233/api`（需与后端代理一致）；`VITE_SHARE_WEB_BASE_URL` 为可选，用于分享链接的域名。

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

### Agent 集成配置（config）

Agent 列表与类型定义位于 `src/config/` 与 `src/types/agent.ts`，集成新 Agent 时需遵守以下规则：

- **配置文件**：`src/config/agents.ts` 导出 `agents` 数组；类型为 `Agent[]`，定义在 `src/types/agent.ts`。业务通过 `src/config/index.ts` 统一导出。
- **字段约定**：
  - `id`：唯一标识，英文，与后端路由一致（如 `doc-review`、`agent-one`）。
  - `title`：侧边栏与选择弹窗中的显示名称。
  - `description`：简要描述，用于选择弹窗展示。
  - `icon`：来自 `solid-icons` 的组件，签名为 `(props: { class?: string }) => JSX.Element`。
  - `apiPath`：后端 API 路径，相对路径（如 `/agents/doc-review`），会与 `VITE_API_BASE_URL` 拼接后请求。
- **新增 Agent**：在 `agents` 数组中追加一项，保证后端已提供对应 `apiPath` 的流式接口；参数与输出由 `parameterService` / `appConfigStore` 与后端 `/parameters` 配置联动。

### 工作流执行

- **流式模式**：`workflowService.runWorkflowStreaming` 发起请求并消费 SSE，处理 `text_chunk`、`node_started`、`node_finished`、`workflow_finished` 等事件；文本支持 `<think>` 标签解析为深度思考块。
- **输入构建**：`buildWorkflowInputs` 根据当前 Agent 参数配置（文本变量、文件变量）组装 `inputs`，由 ChatInput 在发送时调用。

### 文件上传

- 传输方式：`local_file`（先上传拿 `upload_file_id`）、`remote_url`。
- 文件变量与类型限制由 `parameterService` / `appConfigStore` 与后端参数配置决定。

### 分享

- 分享由 `shareStore` / `shareService` 创建；快照含原始 content 与每条消息的 `editDecisions`。
- 分享页用 `shareContentResolver` 做带颜色标记的解析（`getEditDecisionsForMessage`、`buildResolvedContentWithColorMarkers`），`ShareViewPage` 整体渲染；路由由 `navigation.isSharePath` / `getShareTokenFromPath` 识别（如 `/s/:token`）。

### 管理后台

- `/admin` 需登录且具备后台权限；`adminAccess` 负责校验。管理后台页提供文档管理、上传配置等能力。

### 编辑块

- `editBlockStore` 存每条消息的编辑块决策（修改前/修改后选择）；分享时通过 `getEditDecisionsForMessage` 写入快照，分享页还原红/绿展示。

### 规范

项目遵循 `rules/` 下 Solid 规则（核心原则、状态、副作用、组件、样式与动效），例如：逻辑下沉到 stores/services、组件声明式渲染、条件用 `<Show>`/列表用 `<For>`、流式追加用 `produce` 等。

## 参考资源

- [SolidJS 文档](https://docs.solidjs.com/)
- [Tailwind 文档](https://tailwindcss.com/docs/installation/using-vite)
- [Bun 官网](https://bun.com/)
- **项目文档**：[Agent平台使用文档.md](Agent平台使用文档.md)（用户向）；`docs/` 下设计/方案文档（如 [share-final-render-plan.md](docs/share-final-render-plan.md)、[需求设计文档.md](docs/需求设计文档.md)）供开发参考。

## 部署

构建产物在 `dist/`，可部署到任意静态托管或配合 Nginx 等反向代理。`deploy/` 目录下有 Nginx 配置示例（如 `nginx-images-fonts.conf`、`nginx-doc-proxy.conf`）供参考。
