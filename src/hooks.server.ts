import type { Handle } from '@sveltejs/kit/hooks';
import { isLang } from '#lib/i18n/langs.ts';

// Set <html lang> from the first path segment of the prerendered page.
export const handle: Handle = ({ event, resolve }) => {
	const seg = event.params.lang;
	const lang = seg && isLang(seg) ? seg : 'en';
	return resolve(event, { transformPageChunk: ({ html }) => html.replace('%lang%', lang) });
};
