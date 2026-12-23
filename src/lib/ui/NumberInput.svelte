<script lang="ts">
	import { currentLang } from '#lib/i18n/index.ts';

	let {
		label,
		value = $bindable(),
		min = -Infinity,
		max = Infinity,
		step = 1,
		suffix
	}: {
		label: string;
		value: number;
		min?: number;
		max?: number;
		step?: number;
		suffix?: string;
	} = $props();

	const id = $props.id();
	const locale = $derived(currentLang() === 'de' ? 'de-DE' : 'en-US');
	const show = (v: number) =>
		v.toLocaleString(locale, { useGrouping: false, maximumFractionDigits: 10 });

	let text = $state('');
	let focused = false;
	// Mirror outside changes (sliders, resets) unless the user is typing.
	$effect(() => {
		const v = value;
		const l = locale;
		void l;
		if (!focused) text = show(v);
	});

	/** Accepts "0,5" and "0.5"; null if it is not a number. */
	function parse(s: string): number | null {
		const n = Number(s.trim().replace(',', '.'));
		return s.trim() === '' || !Number.isFinite(n) ? null : n;
	}

	function oninput() {
		const n = parse(text);
		if (n !== null && n >= min && n <= max) value = n;
	}

	function onblur() {
		focused = false;
		const n = parse(text);
		if (n !== null) value = Math.min(max, Math.max(min, n));
		text = show(value);
	}

	function onkeydown(e: KeyboardEvent) {
		if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
		e.preventDefault();
		const dir = e.key === 'ArrowUp' ? 1 : -1;
		// Round to the step's precision to avoid 0.30000000000000004.
		const next = Math.round((value + dir * step) * 1e10) / 1e10;
		value = Math.min(max, Math.max(min, next));
		text = show(value);
	}
</script>

<div class="field">
	<label for={id}>{label}</label>
	<div class="box">
		<input
			{id}
			type="text"
			inputmode="decimal"
			autocomplete="off"
			class="tabular"
			bind:value={text}
			{oninput}
			{onblur}
			onfocus={() => (focused = true)}
			{onkeydown}
		/>
		{#if suffix}<span class="suffix">{suffix}</span>{/if}
	</div>
</div>

<style>
	.field {
		display: grid;
		gap: 0.15rem;
		min-width: 0;
	}
	label {
		font-size: 0.9rem;
		color: var(--ink-2);
	}
	.box {
		display: flex;
		align-items: center;
		gap: 0.4rem;
		background: var(--surface);
		border: 1px solid var(--border);
		border-radius: 8px;
		padding: 0.3rem 0.6rem;
	}
	.box:focus-within {
		border-color: var(--accent);
		outline: 2px solid var(--accent);
		outline-offset: 1px;
	}
	input {
		flex: 1;
		min-width: 0;
		border: 0;
		outline: 0;
		background: none;
		color: var(--ink);
		font: inherit;
		font-weight: 600;
	}
	.suffix {
		color: var(--ink-2);
		font-size: 0.9rem;
	}
</style>
