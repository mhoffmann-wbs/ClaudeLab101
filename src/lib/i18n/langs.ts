// Kept free of $app imports so server hooks and param matchers can use it.
export const langs = ['en', 'de'] as const;
export type Lang = (typeof langs)[number];

/** A value given once per language, e.g. a module title. */
export type Localized<T = string> = Record<Lang, T>;

export const langNames: Localized = { en: 'English', de: 'Deutsch' };

export function isLang(value: string): value is Lang {
	return (langs as readonly string[]).includes(value);
}
