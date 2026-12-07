import { resolveUiLocale } from './ui-locales.js';

describe('resolveUiLocale', () => {
  it('prefers the ui_locales the client asked for', () => {
    expect(resolveUiLocale('en pt-BR', 'pt-BR')).toBe('en');
  });

  it('skips ui_locales it does not support', () => {
    expect(resolveUiLocale('fr-FR de en', undefined)).toBe('en');
  });

  it('falls back to the browser languages by quality', () => {
    expect(resolveUiLocale(undefined, 'fr;q=0.9, en;q=0.8, pt;q=0.5')).toBe(
      'en',
    );
  });

  it('matches a regional variant by its language', () => {
    expect(resolveUiLocale(undefined, 'pt-PT')).toBe('pt-BR');
    expect(resolveUiLocale(undefined, 'en-GB')).toBe('en');
  });

  it('ignores languages the browser refused', () => {
    expect(resolveUiLocale(undefined, 'en;q=0, pt-BR;q=0.5')).toBe('pt-BR');
  });

  it('uses Portuguese when nothing matches', () => {
    expect(resolveUiLocale(undefined, 'ja, zh;q=0.8')).toBe('pt-BR');
    expect(resolveUiLocale(undefined, undefined)).toBe('pt-BR');
    expect(resolveUiLocale('', '*')).toBe('pt-BR');
  });
});
