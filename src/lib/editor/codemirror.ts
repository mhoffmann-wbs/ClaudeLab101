// CodeMirror setup for the Config Lab's file editor (settings JSON, CLAUDE.md and rules Markdown,
// scripts as plain text).
// Imported dynamically from lib/lab/FileEditor.svelte (client only). Adapted from SQLLab101's editor.
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
import { json } from '@codemirror/lang-json';
import { markdown } from '@codemirror/lang-markdown';
import { HighlightStyle, bracketMatching, syntaxHighlighting } from '@codemirror/language';
import { EditorState } from '@codemirror/state';
import { EditorView, keymap, lineNumbers, placeholder } from '@codemirror/view';
import { tags } from '@lezer/highlight';
import type { FileLanguage } from '#lib/lab/files.ts';

const languages = { json, markdown, text: () => [] };

// Colours come from the theme tokens, so light/dark switch without reconfiguring.
const highlight = HighlightStyle.define([
	{ tag: [tags.keyword, tags.heading], color: 'var(--code-keyword)', fontWeight: '600' },
	{ tag: tags.propertyName, color: 'var(--code-title)' },
	{ tag: [tags.string, tags.special(tags.string)], color: 'var(--code-string)' },
	{ tag: [tags.number, tags.bool, tags.null], color: 'var(--code-number)' },
	{ tag: [tags.monospace, tags.url], color: 'var(--code-string)' },
	{ tag: [tags.processingInstruction, tags.meta], color: 'var(--muted)' },
	{
		tag: [tags.lineComment, tags.blockComment, tags.comment],
		color: 'var(--muted)',
		fontStyle: 'italic'
	},
	{ tag: tags.emphasis, fontStyle: 'italic' },
	{ tag: tags.strong, fontWeight: '600' }
]);

const theme = EditorView.theme({
	'&': { fontSize: '0.88rem', background: 'var(--surface)', color: 'var(--ink)' },
	'&.cm-focused': { outline: '2px solid var(--accent)', outlineOffset: '-1px' },
	'.cm-content': { fontFamily: 'var(--mono)', padding: '0.5rem 0', caretColor: 'var(--ink)' },
	'.cm-gutters': {
		background: 'var(--surface-2)',
		color: 'var(--muted)',
		border: 'none',
		fontFamily: 'var(--mono)'
	},
	'.cm-placeholder': { color: 'var(--muted)' },
	'.cm-cursor': { borderLeftColor: 'var(--ink)' },
	'&.cm-focused .cm-selectionBackground, .cm-selectionBackground, ::selection': {
		background: 'color-mix(in srgb, var(--accent) 25%, transparent) !important'
	},
	'.cm-matchingBracket': { background: 'color-mix(in srgb, var(--accent) 20%, transparent)' }
});

export interface FileEditor {
	view: EditorView;
	/** Show another file: new text, language, label and placeholder; its own undo history. */
	open(file: { text: string; language: FileLanguage; label: string; placeholder?: string }): void;
	/** Replace the text of the open file (a preset or reset), as one undoable change. */
	setText(text: string): void;
	destroy(): void;
}

export function createFileEditor(opts: {
	parent: HTMLElement;
	text: string;
	language: FileLanguage;
	label: string;
	placeholder?: string;
	onChange: (text: string) => void;
}): FileEditor {
	const state = (text: string, lang: FileLanguage, label: string, hint?: string) =>
		EditorState.create({
			doc: text,
			extensions: [
				lineNumbers(),
				history(),
				bracketMatching(),
				keymap.of([...defaultKeymap, ...historyKeymap, indentWithTab]),
				EditorState.tabSize.of(2),
				languages[lang](),
				EditorView.contentAttributes.of({ 'aria-label': label }),
				placeholder(hint ?? ''),
				syntaxHighlighting(highlight),
				theme,
				EditorView.lineWrapping,
				EditorView.updateListener.of((u) => {
					if (u.docChanged) opts.onChange(u.state.doc.toString());
				})
			]
		});
	const view = new EditorView({
		parent: opts.parent,
		state: state(opts.text, opts.language, opts.label, opts.placeholder)
	});
	return {
		view,
		open(file) {
			view.setState(state(file.text, file.language, file.label, file.placeholder));
		},
		setText(text) {
			if (text === view.state.doc.toString()) return;
			view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: text } });
		},
		destroy: () => view.destroy()
	};
}
