import { resolve } from '$app/paths';
import type { Lang } from '#lib/i18n/langs.ts';

// All internal links go through these helpers so the GitHub Pages base path and
// the trailing slash (trailingSlash = 'always') are applied consistently.

export function homeHref(lang: Lang): string {
	return resolve('/[lang=lang]', { lang }) + '/';
}

export function chapterHref(lang: Lang, chapter: string): string {
	return resolve('/[lang=lang]/[chapter]', { lang, chapter }) + '/';
}

export function moduleHref(lang: Lang, chapter: string, module: string): string {
	return resolve('/[lang=lang]/[chapter]/[module]', { lang, chapter, module }) + '/';
}

export function missionsHref(lang: Lang): string {
	return resolve('/[lang=lang]/missions', { lang }) + '/';
}

export function missionHref(lang: Lang, id: string): string {
	return resolve('/[lang=lang]/missions/[id]', { lang, id }) + '/';
}

/** The Config Lab, optionally opened on a preset (lib/lab/presets.ts; read in the browser). */
export function labHref(lang: Lang, preset?: string): string {
	const href = resolve('/[lang=lang]/lab', { lang }) + '/';
	return preset ? `${href}?preset=${encodeURIComponent(preset)}` : href;
}

export function explorerHref(lang: Lang, preset?: string): string {
	const href = resolve('/[lang=lang]/explorer', { lang }) + '/';
	return preset ? `${href}?preset=${encodeURIComponent(preset)}` : href;
}

/**
 * The same page in another language, built from the route id and params. (Slicing the pathname
 * doesn't work: during prerendering resolve() yields relative paths like `../../`.)
 */
export function switchLangHref(
	route: string | null,
	params: { chapter?: string; module?: string; id?: string },
	lang: Lang
): string {
	if (route === '/[lang=lang]/missions/[id]' && params.id) return missionHref(lang, params.id);
	if (route === '/[lang=lang]/missions') return missionsHref(lang);
	if (route === '/[lang=lang]/lab') return labHref(lang);
	if (route === '/[lang=lang]/explorer') return explorerHref(lang);
	if (params.chapter && params.module) return moduleHref(lang, params.chapter, params.module);
	if (params.chapter) return chapterHref(lang, params.chapter);
	return homeHref(lang);
}
