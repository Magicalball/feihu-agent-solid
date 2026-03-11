/**
 * 知识库标签类型，与 GET /api/knowledge/tags 等接口约定一致。
 */
export interface TagItem {
  id: number;
  name: string;
  isDefault: boolean;
  createdAt?: string;
  updatedAt?: string;
}
