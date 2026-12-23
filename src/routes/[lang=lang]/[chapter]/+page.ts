import { error } from '@sveltejs/kit';
import { langs } from '#lib/i18n/langs.ts';
import { chapters } from '#lib/modules/chapters.ts';
import { getChapter, loadArt, modulesOf } from '#lib/modules/registry.ts';
import type { EntryGenerator, PageLoad } from './$types';

export const entries: EntryGenerator = () =>
	langs.flatMap((lang) => chapters.map((c) => ({ lang, chapter: c.id })));

export const load: PageLoad = async ({ params }) => {
	const chapter = getChapter(params.chapter);
	if (!chapter) error(404);
	const modules = await Promise.all(
		modulesOf(chapter.id).map(async (m) => ({ ...m, Art: await loadArt(m) }))
	);
	return { chapter, modules };
};
