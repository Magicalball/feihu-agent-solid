import { createSignal } from 'solid-js';

// 应用页面状态：'welcome' | 'agent-select' | 'chat'
export type AppPage = 'welcome' | 'agent-select' | 'chat';

export const [currentPage, setCurrentPage] = createSignal<AppPage>('welcome');

// 切换到 Agent 选择页面
export const showAgentSelector = () => {
  setCurrentPage('agent-select');
};

// 切换到聊天页面
export const showChat = () => {
  setCurrentPage('chat');
};

// 返回欢迎页面
export const showWelcome = () => {
  setCurrentPage('welcome');
};

