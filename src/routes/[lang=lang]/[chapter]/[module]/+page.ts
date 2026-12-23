import { error } from '@sveltejs/kit';
import { langs } from '#lib/i18n/langs.ts';
import {
	getChapter,
	getModule,
	loadContent,
	modules,
	readingOrder,
	relatedOf
} from '#lib/modules/registry.ts';
import type { EntryGenerator, PageLoad } from './$types';

export const entries: EntryGenerator = () =>
	langs.flatMap((lang) => modules.map((m) => ({ lang, chapter: m.chapter, module: m.slug })));

export const load: PageLoad = async ({ params, parent }) => {
	const { lang } = await parent();
	const meta = getModule(params.chapter, params.module);
	const chapter = getChapter(params.chapter);
	if (!meta || !chapter) error(404);

	const i = readingOrder.indexOf(meta);
	return {
		meta,
		chapter,
		Content: await loadContent(meta, lang),
		related: relatedOf(meta),
		prev: readingOrder[i - 1],
		next: readingOrder[i + 1]
	};
};
