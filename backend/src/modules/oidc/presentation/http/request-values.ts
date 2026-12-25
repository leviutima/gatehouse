import type { Request } from 'express';

export function single(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

export function withLocale(request: Request, url: string): string {
  const uiLocales = single(request.query.ui_locales);
  if (!uiLocales) {
    return url;
  }
  const separator = url.includes('?') ? '&' : '?';
  return `${url}${separator}ui_locales=${encodeURIComponent(uiLocales)}`;
}
