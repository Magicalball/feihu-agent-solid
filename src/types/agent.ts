// Agent 相关类型定义

import type { JSX } from 'solid-js';

export interface Agent {
  id: string;
  title: string;
  description: string;
  /** 图标渲染函数，返回 SVG JSX 元素 */
  icon: (props: { class?: string }) => JSX.Element;
}

