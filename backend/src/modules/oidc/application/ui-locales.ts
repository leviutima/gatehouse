export const UI_LOCALES = ['pt-BR', 'en'] as const;

export type UiLocale = (typeof UI_LOCALES)[number];

export const DEFAULT_UI_LOCALE: UiLocale = 'pt-BR';

export function resolveUiLocale(
  uiLocales: string | undefined,
  acceptLanguage: string | undefined,
): UiLocale {
  const requested = [
    ...(uiLocales?.split(' ') ?? []),
    ...byQuality(acceptLanguage),
  ];
  for (const tag of requested) {
    const locale = matchLocale(tag.trim());
    if (locale) {
      return locale;
    }
  }
  return DEFAULT_UI_LOCALE;
}

function byQuality(header: string | undefined): string[] {
  if (!header) {
    return [];
  }
  return header
    .split(',')
    .map((part, index) => {
      const [tag, ...params] = part.trim().split(';');
      const q = params
        .map((param) => param.trim())
        .find((param) => param.startsWith('q='));
      const quality = q ? Number(q.slice(2)) : 1;
      return { tag, quality: Number.isNaN(quality) ? 0 : quality, index };
    })
    .filter(({ tag, quality }) => tag.length > 0 && quality > 0)
    .sort((a, b) => b.quality - a.quality || a.index - b.index)
    .map(({ tag }) => tag);
}

function matchLocale(tag: string): UiLocale | undefined {
  const lower = tag.toLowerCase();
  const exact = UI_LOCALES.find((locale) => locale.toLowerCase() === lower);
  if (exact) {
    return exact;
  }
  const language = lower.split('-')[0];
  return UI_LOCALES.find(
    (locale) => locale.toLowerCase().split('-')[0] === language,
  );
}
