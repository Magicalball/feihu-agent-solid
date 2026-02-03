// API 参数配置相关类型定义

export interface TextInputConfig {
  variable: string;
  label: string;
  type: string;
  max_length?: number;
  required: boolean;
  options?: string[];
  placeholder?: string;
  default: string;
  hint?: string;
}

export interface ParagraphConfig {
  variable: string;
  label: string;
  type: string;
  max_length?: number;
  required: boolean;
  options?: string[];
  placeholder?: string;
  default: string;
  hint?: string;
}

export interface SelectConfig {
  variable: string;
  label: string;
  type: string;
  max_length?: number;
  required: boolean;
  options: string[];
  placeholder?: string;
  default: string;
  hint?: string;
}

// 文件输入配置（在 user_input_form 中的 file 字段）
export interface FileInputConfig {
  variable: string;
  label: string;
  type: string;
  max_length?: number;
  required: boolean;
  options?: string[];
  placeholder?: string;
  default: string;
  hint?: string;
  allowed_file_upload_methods: ('remote_url' | 'local_file')[];
  allowed_file_types: string[]; // 如 ["document", "image"]
  allowed_file_extensions?: string[];
}

export interface UserInputFormItem {
  'text-input'?: TextInputConfig;
  paragraph?: ParagraphConfig;
  select?: SelectConfig;
  file?: FileInputConfig; // 真实 API 中使用 file 而不是 file_upload
  'file_upload'?: FileInputConfig; // 保留兼容性
}

// file_upload 顶层配置中的类型配置（如 image）
export interface FileUploadTypeConfig {
  enabled: boolean;
  number_limits: number;
  transfer_methods: ('remote_url' | 'local_file')[];
  detail?: string; // 图片质量等
}

// file_upload 顶层配置
export interface FileUploadConfig {
  enabled?: boolean;
  allowed_file_types?: string[];
  allowed_file_extensions?: string[];
  allowed_file_upload_methods?: ('remote_url' | 'local_file')[];
  number_limits?: number;
  document?: FileUploadTypeConfig;
  image?: FileUploadTypeConfig;
  audio?: FileUploadTypeConfig;
  video?: FileUploadTypeConfig;
  custom?: FileUploadTypeConfig;
  fileUploadConfig?: {
    file_size_limit: number;
    batch_count_limit: number;
    image_file_size_limit: number;
    video_file_size_limit: number;
    audio_file_size_limit: number;
    workflow_file_upload_limit: number;
    image_file_batch_limit: number;
    single_chunk_attachment_limit: number;
  };
}

export interface SystemParameters {
  file_size_limit: number; // MB
  image_file_size_limit: number; // MB
  audio_file_size_limit: number; // MB
  video_file_size_limit: number; // MB
  workflow_file_upload_limit?: number;
}

export interface ParameterResponse {
  opening_statement?: string;
  suggested_questions?: string[];
  suggested_questions_after_answer?: {
    enabled: boolean;
  };
  speech_to_text?: {
    enabled: boolean;
  };
  text_to_speech?: {
    enabled: boolean;
    voice?: string;
    language?: string;
  };
  retriever_resource?: {
    enabled: boolean;
  };
  annotation_reply?: {
    enabled: boolean;
  };
  more_like_this?: {
    enabled: boolean;
  };
  user_input_form: UserInputFormItem[];
  sensitive_word_avoidance?: {
    enabled: boolean;
  };
  file_upload?: FileUploadConfig;
  system_parameters?: SystemParameters;
}

export interface AppInfo {
  name: string;
  description: string;
  tags: string[];
  mode: string;
  author_name: string;
}

