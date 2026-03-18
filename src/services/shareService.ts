import type { ApiResponse } from '../types/auth';
import type {
  CreateShareRequest,
  PublicShareData,
  ShareErrorData,
  SharePageResult,
  ShareSnapshot,
  SavedSharePageResult,
} from '../types/share';
import { API_BASE_URL } from './config';
import { requestWithAuth } from './request';

const SHARES_API_URL = `${API_BASE_URL}/shares`;
/** 公开分享数据请求基路径：同源部署（相对 /api）时用 /api/public 由 Nginx 转后端 /s/，避免与前端路由 /s/:token 冲突；绝对 URL 时仍用原 host 的 /s/ */
const PUBLIC_SHARE_API_BASE = API_BASE_URL.startsWith('http')
  ? API_BASE_URL.replace(/\/api$/, '')
  : '/api/public';
const SHARE_WEB_BASE_URL = (import.meta.env.VITE_SHARE_WEB_BASE_URL as string | undefined)?.replace(/\/$/, '');

export class ShareApiError extends Error {
  code: number;
  errorCode?: string;

  constructor(message: string, code: number, errorCode?: string) {
    super(message);
    this.name = 'ShareApiError';
    this.code = code;
    this.errorCode = errorCode;
  }
}

async function parseApiBody<T>(res: Response): Promise<ApiResponse<T | ShareErrorData>> {
  return (await res.json().catch(() => ({
    code: res.status,
    message: '请求失败',
    data: null,
  }))) as ApiResponse<T | ShareErrorData>;
}

async function parseDataOrThrow<T>(res: Response): Promise<T> {
  const body = await parseApiBody<T>(res);
  if (body.code === 200 && body.data != null) {
    return body.data as T;
  }

  const data = body.data as ShareErrorData | null;
  throw new ShareApiError(body.message || '请求失败', body.code || res.status, data?.errorCode);
}

export async function createShare(payload: CreateShareRequest): Promise<ShareSnapshot> {
  const res = await requestWithAuth(SHARES_API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return parseDataOrThrow<ShareSnapshot>(res);
}

export async function findMyShareByConversationTurn(
  conversationId: number,
  turnId: string
): Promise<ShareSnapshot | null> {
  const res = await requestWithAuth(
    `${SHARES_API_URL}/by-turn?conversationId=${conversationId}&turnId=${encodeURIComponent(turnId)}`,
    { method: 'GET' }
  );
  return parseDataOrThrow<ShareSnapshot | null>(res);
}

export async function getMyShares(page = 0, size = 20): Promise<SharePageResult> {
  const res = await requestWithAuth(`${SHARES_API_URL}?page=${page}&size=${size}`, {
    method: 'GET',
  });
  return parseDataOrThrow<SharePageResult>(res);
}

export async function findMyShareByConversationId(conversationId: number): Promise<ShareSnapshot | null> {
  const pageSize = 100;
  let page = 0;
  while (true) {
    const data = await getMyShares(page, pageSize);
    const hit = data.list.find((item) => item.conversationId === conversationId && !item.revokedAt);
    if (hit) return hit;
    const hasNext = (page + 1) * data.size < data.total;
    if (!hasNext) return null;
    page += 1;
  }
}

export async function revokeShare(shareId: number): Promise<void> {
  const res = await requestWithAuth(`${SHARES_API_URL}/${shareId}`, {
    method: 'DELETE',
  });
  const body = await parseApiBody<null>(res);
  if (body.code !== 200) {
    throw new ShareApiError(body.message || '撤销分享失败', body.code || res.status);
  }
}

export async function getPublicShareByToken(token: string): Promise<PublicShareData> {
  const res = await requestWithAuth(`${PUBLIC_SHARE_API_BASE}/s/${encodeURIComponent(token)}`, {
    method: 'GET',
    skipAuth: true,
  });
  return parseDataOrThrow<PublicShareData>(res);
}

export async function getSavedShares(page = 0, size = 20): Promise<SavedSharePageResult> {
  const res = await requestWithAuth(`${SHARES_API_URL}/saved?page=${page}&size=${size}`, {
    method: 'GET',
  });
  return parseDataOrThrow<SavedSharePageResult>(res);
}

function extractTokenFromPublicUrl(publicUrl: string): string | null {
  if (!publicUrl) return null;
  try {
    const url = new URL(publicUrl);
    const match = url.pathname.match(/^\/s\/([^/?#]+)/);
    return match?.[1] ?? null;
  } catch {
    const match = publicUrl.match(/\/s\/([^/?#]+)/);
    return match?.[1] ?? null;
  }
}

function getShareWebBaseUrl(): string {
  if (SHARE_WEB_BASE_URL) return SHARE_WEB_BASE_URL;
  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin.replace(/\/$/, '');
  }
  return '';
}

export function buildShareViewUrl(share: Pick<ShareSnapshot, 'token' | 'publicUrl'>): string {
  const token = share.token || extractTokenFromPublicUrl(share.publicUrl);
  if (!token) return share.publicUrl;
  const base = getShareWebBaseUrl();
  const path = `/s/${encodeURIComponent(token)}`;
  return base ? `${base}${path}` : path;
}

