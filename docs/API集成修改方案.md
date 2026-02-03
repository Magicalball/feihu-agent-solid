# API 集成修改方案

## 一、需求分析

根据新的 API 文档，需要实现以下功能：

1. **文件上传接口**：需要添加 `user` 参数
2. **参数配置接口**：调用 `/parameters` 获取应用配置
3. **动态构建 inputs**：根据 `/parameters` 返回的配置动态构建请求参数
4. **用户 ID 管理**：统一管理用户标识，确保文件上传和消息发送使用相同的 user

## 二、设计修改方案

### 2.1 类型定义

创建 `src/types/parameter.ts`：
- `ParameterResponse` - `/parameters` 接口响应类型
- `UserInputForm` - 用户输入表单配置
- `FileUploadConfig` - 文件上传配置

### 2.2 服务层

1. **parameterService.ts**：
   - `fetchParameters()` - 获取应用参数配置
   - `fetchAppInfo()` - 获取应用基本信息（可选）

2. **fileService.ts**：
   - 修改 `uploadFile()` 添加 `user` 参数

3. **userService.ts**（新建）：
   - 管理用户 ID（生成或从 localStorage 读取）

### 2.3 状态管理

创建 `src/stores/appConfigStore.ts`：
- 存储应用参数配置
- 存储用户输入表单配置
- 存储文件上传配置

### 2.4 组件修改

1. **App.tsx**：
   - 在组件挂载时调用 `fetchParameters()`
   - 初始化用户 ID

2. **ChatInput.tsx**：
   - 根据 `user_input_form` 配置动态构建 inputs
   - 根据 `file_upload` 配置确定文件变量名和类型
   - 使用统一的用户 ID

3. **FileUploadMenu.tsx**：
   - 根据 `file_upload` 配置显示/隐藏上传功能
   - 根据配置限制文件数量和类型

## 三、实现细节

### 3.1 用户 ID 管理

```typescript
// src/services/userService.ts
const USER_ID_KEY = 'agent_user_id';

export const getOrCreateUserId = (): string => {
  let userId = localStorage.getItem(USER_ID_KEY);
  if (!userId) {
    userId = `user-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    localStorage.setItem(USER_ID_KEY, userId);
  }
  return userId;
};
```

### 3.2 参数配置获取

```typescript
// src/services/parameterService.ts
export const fetchParameters = async (): Promise<ParameterResponse> => {
  const response = await fetch(`${API_BASE_URL}/parameters`, {
    headers: getAuthHeaders(),
  });
  
  if (!response.ok) {
    throw new Error('获取参数配置失败');
  }
  
  return await response.json();
};
```

### 3.3 动态构建 inputs

根据 `user_input_form` 配置：
- 查找 `paragraph` 或 `text-input` 类型的输入框
- 使用配置中的 `variable` 作为 inputs 的 key
- 根据 `file_upload` 配置确定文件变量名

### 3.4 文件上传配置

根据 `file_upload.document` 配置：
- 检查 `enabled` 是否启用
- 检查 `number_limits` 限制文件数量
- 检查 `transfer_methods` 支持的传输方式

## 四、符合 Solid Rules 的要点

1. **状态管理**：使用 `createStore` 管理配置状态
2. **副作用处理**：在 `onMount` 中调用 API，不在组件顶层
3. **派生状态**：使用 `createMemo` 计算文件变量名等
4. **服务封装**：所有 API 调用封装在 service 层

## 五、实施步骤

1. 创建类型定义文件
2. 创建 userService
3. 创建 parameterService
4. 创建 appConfigStore
5. 修改 fileService 添加 user 参数
6. 修改 App.tsx 初始化配置
7. 修改 ChatInput.tsx 动态构建 inputs
8. 修改 FileUploadMenu.tsx 根据配置显示

