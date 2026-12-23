<script lang="ts">
	let {
		label,
		value = $bindable(),
		min,
		max,
		step = 1,
		format = (v: number) => String(v)
	}: {
		label: string;
		value: number;
		min: number;
		max: number;
		step?: number;
		format?: (v: number) => string;
	} = $props();

	const id = $props.id();
</script>

<div class="slider">
	<label for={id}>
		<span>{label}</span>
		<output for={id} class="tabular">{format(value)}</output>
	</label>
	<input {id} type="range" {min} {max} {step} bind:value />
</div>

<style>
	.slider {
		display: grid;
		gap: 0.15rem;
		min-width: 0;
	}
	label {
		display: flex;
		justify-content: space-between;
		gap: 1rem;
		font-size: 0.9rem;
		color: var(--ink-2);
	}
	output {
		font-weight: 600;
		color: var(--ink);
		white-space: nowrap;
	}
	input {
		width: 100%;
		accent-color: var(--accent);
	}
</style>
