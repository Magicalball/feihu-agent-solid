export type AppPath = '/' | '/admin';

export function getCurrentPath(): string {
  return window.location.pathname || '/';
}

export function isSharePath(pathname: string): boolean {
  return /^\/s\/[^/]+$/.test(pathname);
}

export function getShareTokenFromPath(pathname: string): string | null {
  const m = pathname.match(/^\/s\/([^/]+)$/);
  if (!m?.[1]) return null;
  return decodeURIComponent(m[1]);
}

export function pushPath(path: AppPath): void {
  window.history.pushState({}, '', path);
}

export function replacePath(path: AppPath): void {
  window.history.replaceState({}, '', path);
}

