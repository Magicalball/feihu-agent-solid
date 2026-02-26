// Agent 配置

import type { Agent } from '../types/agent';
import { FiFolder } from 'solid-icons/fi';
import { IoCubeOutline } from 'solid-icons/io'

/**
 * 预定义的 Agent 列表
 * 每个 Agent 包含：
 * - id: 唯一标识
 * - title: 显示名称
 * - description: 描述信息
 * - icon: 图标组件 (来自 solid-icons)
 * - apiPath: 后端 API 路径
 */
export const agents: Agent[] = [
  {
    id: 'doc-review',
    title: '文档评审',
    description: '需求文档评审助手，支持多种文档格式的评审和分析',
    icon: FiFolder,
    apiPath: '/agents/doc-review',
  },
  // {
  //   id: 'redoc-advice',
  //   title: '文档修复Agent',
  //   description: '根据规则库为不符合要求的需求文档提供修复建议',
  //   icon: FiFileText,
  //   apiPath: '/agents/redoc-advice',
  // },
  // {
  //   id: 'agent-doc',
  //   title: '多功能问答器',
  //   description: '多功能问答器，支持多种问答模式',
  //   icon: FiFileText,
  //   apiPath: '/agents/agent-doc',
  // },
  // {
  //   id: 'agent-editor',
  //   title: '文件编辑Agent',
  //   description: '文件编辑Agent，针对评审内容进行编辑',
  //   icon: FiFolder,
  //   apiPath: '/agents/agent-editor',
  // },
  {
    id: 'agent-one',
    title: 'Agent模式（实验性功能）',
    description: 'Agent智能体，根据输入内容自行决定评审修改文件或回答问题',
    icon: IoCubeOutline,
    apiPath: '/agents/agent-one',
  }
];

