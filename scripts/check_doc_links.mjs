// Checks that every Claude Code docs page the app links exists in English and German, and that every
// anchor a module uses is on its page (needs the network; not part of CI).
//   node scripts/check_doc_links.mjs
// Run it after adding pages to src/lib/docs/claudeCode.ts or anchors to a module.

import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const source = readFileSync(join(root, 'src/lib/docs/claudeCode.ts'), 'utf8');
const base = source.match(/CC_DOCS = '([^']+)'/)[1];
const pages = [
	...source.match(/ccPages = \{([\s\S]*?)\} as const/)[1].matchAll(/^\t'?([\w/-]+)'?:/gm)
].map((m) => m[1]);

// Anchors used anywhere in src (meta.ts `anchor: '…'`, <DocLink page="…" anchor="…">).
const anchors = new Map();
function walk(dir) {
	for (const name of readdirSync(dir)) {
		const path = join(dir, name);
		if (statSync(path).isDirectory()) walk(path);
		else if (/\.(ts|svelte|md)$/.test(name)) {
			const text = readFileSync(path, 'utf8');
			const found = [
				...text.matchAll(/page: '([\w/-]+)',\s*anchor: '([\w-]+)'/g),
				...text.matchAll(/page="([\w/-]+)"\s+anchor="([\w-]+)"/g)
			];
			for (const [, page, anchor] of found) {
				if (!anchors.has(page)) anchors.set(page, new Set());
				anchors.get(page).add(anchor);
			}
		}
	}
}
walk(join(root, 'src'));

let failed = 0;
let checked = 0;
for (const page of pages) {
	for (const lang of ['en', 'de']) {
		const url = `${base}${lang}/${page}`;
		const res = await fetch(url, { redirect: 'follow' });
		checked++;
		if (!res.ok) {
			failed++;
			console.log(`${res.status} ${url}`);
			continue;
		}
		const html = await res.text();
		for (const anchor of anchors.get(page) ?? []) {
			checked++;
			if (!html.includes(`id="${anchor}"`)) {
				failed++;
				console.log(`missing anchor #${anchor} on ${url}`);
			}
		}
	}
}
for (const page of anchors.keys())
	if (!pages.includes(page)) {
		failed++;
		console.log(`anchor on unknown page ${page}`);
	}
console.log(`${checked - failed} ok, ${failed} broken`);
process.exit(failed ? 1 : 0);
