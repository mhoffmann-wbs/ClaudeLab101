import { describe, expect, it } from 'vitest';
import { langs } from '#lib/i18n/langs.ts';
import { chapters } from './chapters.ts';
import { presetById as explorerPreset } from '#lib/explorer/presets.ts';
import { presetById } from '#lib/lab/presets.ts';
import { loadContent, modules } from './registry.ts';

const contentSources = import.meta.glob<string>('./*/*/content.*.md', {
	eager: true,
	query: '?raw',
	import: 'default'
});
const testFiles = Object.keys(import.meta.glob('./*/*/*.test.ts'));

describe('module registry', () => {
	it('has unique chapter ids numbered 0..n-1', () => {
		expect(new Set(chapters.map((c) => c.id)).size).toBe(chapters.length);
		expect(chapters.map((c) => c.number)).toEqual(chapters.map((_, i) => i));
	});

	it('finds at least one module', () => {
		expect(modules.length).toBeGreaterThan(0);
	});

	it('has content in every language for every module', async () => {
		for (const m of modules) {
			for (const lang of langs) {
				await expect(loadContent(m, lang)).resolves.toBeTruthy();
			}
		}
	}, 60_000); // compiles every module; slow on CI

	it('links the Claude Code docs in every module', () => {
		for (const m of modules)
			expect(m.docs.length, `${m.chapter}/${m.slug} has no docs`).toBeGreaterThan(0);
	});

	it('opens the Config Lab only on presets that exist', () => {
		for (const m of modules)
			if (m.lab?.preset) expect(presetById(m.lab.preset), `${m.chapter}/${m.slug}`).toBeDefined();
	});

	it('points every related entry at a module that exists', () => {
		const ids = new Set(modules.map((m) => `${m.chapter}/${m.slug}`));
		const missing = modules.flatMap((m) =>
			(m.related ?? []).filter((r) => !ids.has(r)).map((r) => `${m.chapter}/${m.slug} → ${r}`)
		);
		expect(missing).toEqual([]);
	});

	it('opens the Session Explorer only on presets that exist', () => {
		const missing = modules
			.filter((m) => m.explorer?.preset && !explorerPreset(m.explorer.preset))
			.map((m) => `${m.chapter}/${m.slug}`);
		expect(missing).toEqual([]);
	});

	it('pins every module’s claims in a test next to it', () => {
		for (const m of modules)
			expect(testFiles, `${m.chapter}/${m.slug} has no <slug>.test.ts`).toContain(
				`./${m.chapter}/${m.slug}/${m.slug}.test.ts`
			);
	});

	it('never starts a content line with an inline DocLink (mdsvex would break the paragraph there)', () => {
		for (const [path, text] of Object.entries(contentSources)) {
			const bad = text.split('\n').filter((line) => line.startsWith('<DocLink'));
			expect(bad, path).toEqual([]);
		}
	});
});
