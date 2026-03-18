export interface ShareSnapshot {
  id: number;
  conversationId: number;
  /** 对应的输出框（轮次）标识：用于同会话多分享、同输出框唯一 */
  turnId?: string;
  title: string;
  token: string;
  createdAt: string;
  revokedAt: string | null;
  publicUrl: string;
}

export interface CreateShareRequest {
  conversationId: number;
  /** 对应的输出框（轮次）标识：用于同会话多分享、同输出框唯一 */
  turnId: string;
  title: string;
  snapshotContent: string;
}

export interface SharePageResult {
  page: number;
  size: number;
  total: number;
  list: ShareSnapshot[];
}

export interface SavedShareItem {
  shareId: number;
  title: string;
  token: string;
  publicUrl: string;
  createdAt: string;
}

export interface SavedSharePageResult {
  page: number;
  size: number;
  total: number;
  list: SavedShareItem[];
}

export interface PublicShareData {
  title: string;
  snapshotContent: string;
}

export interface ShareErrorData {
  errorCode?: string;
}

