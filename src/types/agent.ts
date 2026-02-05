// Agent 相关类型定义

import type { JSX } from 'solid-js';

export interface Agent {
  /** 唯一标识 */
  id: string;
  /** 显示名称 */
  title: string;
  /** 描述信息 */
  description: string;
  /** 图标渲染函数 */
  icon: (props: { class?: string }) => JSX.Element;
  /** 后端 API 路径（相对路径，如 '/agents/doc-review'） */
  apiPath: string;
}

