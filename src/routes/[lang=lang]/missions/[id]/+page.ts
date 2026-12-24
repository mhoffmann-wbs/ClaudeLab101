import { error } from '@sveltejs/kit';
import { langs } from '#lib/i18n/langs.ts';
import { getMission, missions } from '#lib/missions/index.ts';
import { getChapter } from '#lib/modules/registry.ts';
import type { EntryGenerator, PageLoad } from './$types';

export const entries: EntryGenerator = () =>
	langs.flatMap((lang) => missions.map((m) => ({ lang, id: m.id })));

export const load: PageLoad = ({ params }) => {
	const mission = getMission(params.id);
	if (!mission) error(404);
	const chapter = getChapter(mission.chapter);
	if (!chapter) error(404);
	return { id: mission.id, chapter, next: missions[missions.indexOf(mission) + 1]?.id };
};
