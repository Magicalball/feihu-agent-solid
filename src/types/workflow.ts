// Workflow API 相关类型定义

import type { FileType } from '../constants';

export type TransferMethod = 'remote_url' | 'local_file';

export type ResponseMode = 'streaming' | 'blocking';

export type WorkflowStatus = 'running' | 'succeeded' | 'failed' | 'stopped';

export interface FileInput {
  type: FileType; // 文件类型：document | image | audio | video | custom
  transfer_method: TransferMethod;
  upload_file_id?: string; // 仅当 transfer_method 为 'local_file' 时
  remote_url?: string; // 当 transfer_method 为 'remote_url' 时使用
  display_name?: string; // 仅用于前端展示（如文件名/URL），不会影响接口
}

export interface WorkflowRunRequest {
  inputs: Record<string, any>;
  response_mode: ResponseMode;
  user: string;
  files?: Array<object>;
  trace_id?: string;
}

export interface CompletionResponse {
  workflow_run_id: string;
  task_id: string;
  data: {
    id: string;
    workflow_id: string;
    status: WorkflowStatus;
    outputs?: any;
    error?: string;
    elapsed_time?: number;
    total_tokens?: number;
    total_steps: number;
    created_at: number;
    finished_at: number;
  };
}

export type WorkflowEvent = 
  | 'workflow_started'
  | 'node_started'
  | 'text_chunk'
  | 'node_finished'
  | 'workflow_finished';

export interface WorkflowStartedEvent {
  event: 'workflow_started';
  task_id: string;
  workflow_run_id: string;
  data: {
    id: string;
    workflow_id: string;
    created_at: number;
  };
}

export interface NodeStartedEvent {
  event: 'node_started';
  task_id: string;
  workflow_run_id: string;
  data: {
    id: string;
    node_id: string;
    node_type: string;
    title: string;
    index: number;
    predecessor_node_id: string;
    inputs: object;
    created_at: number;
  };
}

export interface TextChunkEvent {
  event: 'text_chunk';
  task_id: string;
  workflow_run_id: string;
  data: {
    text: string;
    reasoning_content?: string;  // 深度思考内容（可选）
    from_variable_selector: Array<any>;
  };
}

export interface NodeFinishedEvent {
  event: 'node_finished';
  task_id: string;
  workflow_run_id: string;
  data: {
    id: string;
    node_id: string;
    index: number;
    predecessor_node_id?: string;
    inputs: object;
    process_data?: any;
    outputs?: any;
    status: WorkflowStatus;
    error?: string;
    elapsed_time?: number;
    execution_metadata: {
      total_tokens?: number;
      total_price?: number;
      currency?: string;
    };
    created_at: number;
  };
}

export interface WorkflowFinishedEvent {
  event: 'workflow_finished';
  task_id: string;
  workflow_run_id: string;
  data: {
    id: string;
    workflow_id: string;
    status: WorkflowStatus;
    outputs?: Record<string, any>;  // 明确为对象类型，可能包含结果
    error?: string;
    elapsed_time?: number;
    total_tokens?: number;
    total_steps: number;
    created_at: number;
    finished_at: number;
  };
}

// 获取 workflow 执行结果的响应类型
export interface WorkflowRunResult {
  id: string;
  workflow_id: string;
  status: WorkflowStatus;
  inputs: Record<string, any>;
  outputs: Record<string, any> | null;  // 可能为 null
  error: string | null;
  total_steps: number;
  total_tokens: number;
  created_at: number;
  finished_at: number;
  elapsed_time: number;
}

export type WorkflowEventData = 
  | WorkflowStartedEvent
  | NodeStartedEvent
  | TextChunkEvent
  | NodeFinishedEvent
  | WorkflowFinishedEvent;

