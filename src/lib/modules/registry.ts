import type { Component } from 'svelte';
import type { Lang, Localized } from '#lib/i18n/langs.ts';
import type { DocRef } from '#lib/docs/claudeCode.ts';
import { chapters, type Chapter } from './chapters.ts';

/** What each `modules/<chapter>/<slug>/meta.ts` exports as default. */
export interface ModuleMetaInput {
	/** Position within the chapter (ascending). */
	order: number;
	title: Localized;
	summary: Localized;
	/** Links to the official Claude Code docs pages the module teaches (at least one). */
	docs: DocRef[];
	/** Other modules worth visiting next, as 'chapter/slug'. */
	related?: string[];
	/** Open the Config Lab from this module: on a preset (lib/lab/presets.ts) or the reference setup. */
	lab?: { preset?: string };
	/** Open the Session Explorer from this module: on a preset (lib/explorer/presets.ts) or the reference. */
	explorer?: { preset?: string };
}

export interface ModuleMeta extends ModuleMetaInput {
	chapter: string;
	slug: string;
}

const metaFiles = import.meta.glob<ModuleMetaInput>('./*/*/meta.ts', {
	eager: true,
	import: 'default'
});
const contentFiles = import.meta.glob<Component>('./*/*/content.*.md', { import: 'default' });
const artFiles = import.meta.glob<Component>('./*/*/Art.svelte', { import: 'default' });

export const modules: ModuleMeta[] = Object.entries(metaFiles)
	.map(([path, meta]) => {
		const [, chapter, slug] = path.split('/');
		if (!chapters.some((c) => c.id === chapter)) {
			throw new Error(`Module ${path} is in unknown chapter "${chapter}" (see chapters.ts)`);
		}
		return { ...meta, chapter, slug };
	})
	.sort((a, b) => a.order - b.order);

// Fail the build early if a 'related' entry points to a module that doesn't exist.
for (const m of modules) {
	for (const r of m.related ?? []) {
		const [chapter, slug] = r.split('/');
		if (!modules.some((o) => o.chapter === chapter && o.slug === slug)) {
			throw new Error(`Module ${m.chapter}/${m.slug} lists unknown related module "${r}"`);
		}
	}
}

export function relatedOf(m: ModuleMeta): ModuleMeta[] {
	return (m.related ?? []).flatMap((r) => {
		const [chapter, slug] = r.split('/');
		return modules.filter((o) => o.chapter === chapter && o.slug === slug);
	});
}

export function modulesOf(chapter: string): ModuleMeta[] {
	return modules.filter((m) => m.chapter === chapter);
}

export function getChapter(id: string): Chapter | undefined {
	return chapters.find((c) => c.id === id);
}

export function getModule(chapter: string, slug: string): ModuleMeta | undefined {
	return modules.find((m) => m.chapter === chapter && m.slug === slug);
}

/** Modules in reading order across all chapters, for previous/next links. */
export const readingOrder: ModuleMeta[] = chapters.flatMap((c) => modulesOf(c.id));

export async function loadContent(m: ModuleMeta, lang: Lang): Promise<Component> {
	const loader = contentFiles[`./${m.chapter}/${m.slug}/content.${lang}.md`];
	if (!loader) throw new Error(`Missing content.${lang}.md for ${m.chapter}/${m.slug}`);
	return loader();
}

/** The module's tile illustration (`Art.svelte` in its folder), if it has one. */
export async function loadArt(m: ModuleMeta): Promise<Component | undefined> {
	return artFiles[`./${m.chapter}/${m.slug}/Art.svelte`]?.();
}
