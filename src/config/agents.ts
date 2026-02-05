// Agent 配置

import type { Agent } from '../types/agent';

/**
 * 预定义的 Agent 列表
 * 每个 Agent 包含：
 * - id: 唯一标识
 * - title: 显示名称
 * - description: 描述信息
 * - icon: 图标名称（对应 AgentAvatar 组件支持的图标）
 */
export const agents: Agent[] = [
  {
    id: 'doc-review',
    title: '文档评审 Agent',
    description: '智能文档评审助手，支持多种文档格式的评审和分析',
    icon: 'document',
  },
];

