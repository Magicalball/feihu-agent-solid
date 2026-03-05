export interface ShareSnapshot {
  id: number;
  conversationId: number;
  title: string;
  token: string;
  createdAt: string;
  revokedAt: string | null;
  publicUrl: string;
}

export interface CreateShareRequest {
  conversationId: number;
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

