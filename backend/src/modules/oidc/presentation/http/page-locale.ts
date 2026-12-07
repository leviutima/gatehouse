import type { Request } from 'express';
import { resolveUiLocale, UiLocale } from '../../application/ui-locales.js';

export function pageLocale(request: Request): UiLocale {
  const uiLocales = request.query.ui_locales;
  return resolveUiLocale(
    typeof uiLocales === 'string' ? uiLocales : undefined,
    request.headers['accept-language'],
  );
}
