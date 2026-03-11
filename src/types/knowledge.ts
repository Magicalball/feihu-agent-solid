/**
 * 知识库/文档管理类型，与《文件管理设计》10.2 接口约定一致。
 */

export interface DocumentItem {
  id: number;
  title: string;
  source: string;
  /** 标签 id，与 PUT 更新文档、列表返回一致 */
  tagId?: number;
  /** 标签名称，列表/更新后返回 */
  tagName?: string;
  /** 创建/上传时间（ISO 8601），后端新增暴露 */
  createdAt?: string;
  /** 最近更新时间（ISO 8601） */
  updatedAt: string;
  downloadUrl: string;
  content?: string;
  status?: number;
  /** 文件元信息（后端存 bucket/objectKey 并生成下载预签名 URL） */
  fileName?: string;
  fileSize?: number;
  fileContentType?: string;
}

export interface DocumentPageResult {
  page: number;
  size: number;
  total: number;
  list: DocumentItem[];
}
