import type { Component } from 'solid-js';

interface AgentAvatarProps {
  class?: string;
}

/**
 * Agent 头像图标组件
 * 从 MessageItem 中提取，符合 Rules-03 组件规范
 */
const AgentAvatar: Component<AgentAvatarProps> = (props) => {
  return (
    <svg
      class={props.class || "w-10 h-10 md:w-11 md:h-11"}
      viewBox="0 0 200 200"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient id="grad2" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#1f2937" />
          <stop offset="50%" stop-color="#4b5563" />
          <stop offset="100%" stop-color="#6b7280" />
        </linearGradient>
      </defs>
      
      <rect width="200" height="200" rx="20" fill="url(#grad2)" />
      
      {/* 网格背景 */}
      <g stroke="rgba(255,255,255,0.1)" stroke-width="2">
        <line x1="40" y1="0" x2="40" y2="200" />
        <line x1="80" y1="0" x2="80" y2="200" />
        <line x1="120" y1="0" x2="120" y2="200" />
        <line x1="160" y1="0" x2="160" y2="200" />
        <line x1="0" y1="40" x2="200" y2="40" />
        <line x1="0" y1="80" x2="200" y2="80" />
        <line x1="0" y1="120" x2="200" y2="120" />
        <line x1="0" y1="160" x2="200" y2="160" />
      </g>
      
      {/* 中心节点 */}
      <circle cx="100" cy="100" r="35" fill="white" opacity="0.2" />
      <circle cx="100" cy="100" r="20" fill="white" opacity="0.4" />
      <circle cx="100" cy="100" r="8" fill="white" />
      
      {/* 辐射连线 */}
      <line x1="100" y1="100" x2="40" y2="40" stroke="white" stroke-width="2" opacity="0.6" />
      <line x1="100" y1="100" x2="160" y2="40" stroke="white" stroke-width="2" opacity="0.6" />
      <line x1="100" y1="100" x2="160" y2="160" stroke="white" stroke-width="2" opacity="0.6" />
      <line x1="100" y1="100" x2="40" y2="160" stroke="white" stroke-width="2" opacity="0.6" />
      
      {/* 激活点 */}
      <circle cx="40" cy="40" r="6" fill="white" />
      <circle cx="160" cy="40" r="6" fill="white" />
      <circle cx="160" cy="160" r="6" fill="white" />
      <circle cx="40" cy="160" r="6" fill="white" />
    </svg>
  );
};

export default AgentAvatar;

