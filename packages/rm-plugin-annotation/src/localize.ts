import type { Localized } from './types';

export function resolveText(value: Localized, lang: string, defaultLang: string): string {
  if (typeof value === 'string') return value;
  return value[lang] ?? value[defaultLang] ?? '';
}
