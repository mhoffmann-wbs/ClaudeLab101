<!--
	Decorative illustration for a chapter tile on the start page (vocabulary in art.css). Each chapter
	tells a short Claude Code story in phases (ArtPhases): while the tile is hovered or focused the
	phases play in a loop and CSS transitions animate between them. At rest it shows the last phase,
	the finished picture. Decisions use the app's colours: runs green (c6), asks orange (c2), refused
	red (.bad).
-->
<script lang="ts">
	import { ART_H, ART_W, range, tr } from './art.ts';
	import { ArtPhases } from './artPhases.svelte.ts';

	let { chapter }: { chapter: string } = $props();

	const PHASES: Record<string, number> = {
		claude: 6,
		prompting: 4,
		'first-session': 6,
		permissions: 4,
		memory: 4,
		workflows: 5,
		skills: 4,
		subagents: 4,
		hooks: 5,
		mcp: 3,
		plugins: 4,
		automation: 5
	};
	const art = new ArtPhases(() => PHASES[chapter] ?? 1);
	const p = $derived(art.phase);

	// claude: what fills the context window, in order (width, colour)
	const PARTS: [number, string][] = [
		[24, 'c7'],
		[32, 'c4'],
		[20, 'c1'],
		[56, 'c2'],
		[28, 'c6']
	];
	const partX = PARTS.map((_, i) => 24 + PARTS.slice(0, i).reduce((a, [w]) => a + w + 2, 0));
	// permissions: the call checks deny, then ask, then allow
	const LISTS = ['bad', 'c2', 'c6'];
	// workflows: explore → plan → code → commit
	const STEPS = [40, 93, 147, 200];
	// memory: instruction files and the bar each one adds to the context
	const MEM = ['c7', 'c1', 'c4'];
</script>

<svg
	class="art"
	viewBox="0 0 {ART_W} {ART_H}"
	aria-hidden="true"
	focusable="false"
	{@attach art.attach}
>
	{#if chapter === 'claude'}
		<!-- the context window fills: system prompt, CLAUDE.md, your message, tool results, the answer -->
		<rect class="ink" x="20" y="40" width="200" height="34" rx="6" />
		{#each PARTS as [w, c], i (i)}
			<rect
				class="t fill ox {c}"
				x={partX[i]}
				y="45"
				width={w}
				height="24"
				rx="3"
				style:opacity={p > i ? 1 : 0}
				style:transform={p > i ? 'none' : 'scaleX(0.1)'}
			/>
		{/each}
		<path class="axis" d="M20,88H220" />
		<path class="guide" d="M200,30V96" />
	{:else if chapter === 'prompting'}
		<!-- a prompt grows from a vague line to what, where (@file) and how you'll know it worked -->
		<path
			class="ink"
			d="M36,12H204a8,8 0 0 1 8,8V80a8,8 0 0 1 -8,8H76L56,106V88H36a8,8 0 0 1 -8,-8V20a8,8 0 0 1 8,-8Z"
		/>
		<g class="t" style:opacity={p >= 1 ? 1 : 0} style:transform={tr(p >= 1 ? 0 : -10)}>
			<rect class="fill" x="44" y="26" width="128" height="8" rx="4" />
		</g>
		<g class="t" style:opacity={p >= 2 ? 1 : 0} style:transform={tr(p >= 2 ? 0 : -10)}>
			<rect class="fill c2" x="44" y="44" width="48" height="10" rx="3" />
			<rect class="soft" x="98" y="45" width="78" height="8" rx="4" />
		</g>
		<g class="t" style:opacity={p >= 3 ? 1 : 0} style:transform={tr(p >= 3 ? 0 : -10)}>
			<circle class="fill c6" cx="49" cy="68" r="6" />
			<path class="line" style="stroke: var(--surface)" d="M46,68l2.5,2.5l4,-5" />
			<rect class="soft" x="62" y="64" width="104" height="8" rx="4" />
		</g>
	{:else if chapter === 'first-session'}
		<!-- you type a prompt; tool calls appear; one asks, you approve it, and the session goes on -->
		<rect class="ink" x="30" y="8" width="180" height="104" rx="6" />
		<path class="axis" d="M30,24H210" />
		{#each range(3) as i (i)}
			<circle class="soft" cx={40 + i * 9} cy="16" r="3" />
		{/each}
		<g class="t" style:opacity={p >= 1 ? 1 : 0}>
			<path class="line" d="M40,36l5,3l-5,3" />
			<rect class="fill" x="52" y="36" width="78" height="6" rx="3" />
		</g>
		{#each [104, 118, 90] as w, i (i)}
			{@const on = p >= [2, 3, 5][i]}
			{@const asking = i === 1 && p === 3}
			<g class="t" style:opacity={on ? 1 : 0} style:transform={tr(on ? 0 : -8)}>
				<circle class="t dot {asking ? 'c2' : 'c6'}" cx="44" cy={57 + i * 18} r="4" />
				<rect class="soft" x="52" y={54 + i * 18} width={w} height="6" rx="3" />
			</g>
		{/each}
		<rect
			class="t ink lit"
			x="120"
			y="66"
			width="78"
			height="22"
			rx="4"
			style:opacity={p === 3 ? 1 : 0}
		/>
	{:else if chapter === 'permissions'}
		<!-- a call goes through the lists in order: no deny rule, no ask rule, an allow rule matches -->
		{#each LISTS as c, i (i)}
			{@const hit = i === 2 && p >= 3}
			<rect
				class="t {hit ? 'fill' : 'soft'} {c}"
				x="64"
				y={22 + i * 30}
				width="146"
				height="16"
				rx="4"
			/>
			<rect class="fill {c}" x="70" y={27 + i * 30} width="6" height="6" rx="1" />
		{/each}
		<path class="axis" d="M38,16V104" />
		<circle
			class="t dot"
			class:c6={p >= 3}
			cx="38"
			cy="10"
			r="7"
			style:transform={tr(0, [0, 20, 50, 80][p])}
		/>
	{:else if chapter === 'memory'}
		<!-- instruction files load into the context: yours, the project's, then a rule once Claude touches its folder -->
		{#each MEM as c, i (i)}
			{@const y = 12 + i * 34}
			<path class="t ink" class:lit={i === 2 && p >= 3} d="M24,{y}H48L56,{y + 8}V{y + 28}H24Z" />
			<rect class="fill {c}" x="29" y={y + 12} width="20" height="4" rx="2" />
			<rect class="soft {c}" x="29" y={y + 19} width="16" height="4" rx="2" />
		{/each}
		<rect class="ink" x="108" y="12" width="112" height="96" rx="6" />
		{#each MEM as c, i (i)}
			{@const on = p > i}
			<rect
				class="t fill {c}"
				x="116"
				y={22 + i * 18}
				width={[84, 64, 48][i]}
				height="12"
				rx="3"
				style:opacity={on ? 1 : 0}
				style:transform={tr(on ? 0 : -40)}
			/>
		{/each}
	{:else if chapter === 'workflows'}
		<!-- explore → plan → code → commit, one step after the other -->
		<path class="axis" d="M40,60H200" />
		<path
			class="t line wire"
			pathLength="1"
			d="M40,60H200"
			style:stroke-dashoffset={1 - Math.max(0, p - 1) / 3}
		/>
		{#each STEPS as x, i (i)}
			<circle class="t {p > i ? 'fill' : 'ink'} c{[1, 7, 4, 6][i]}" cx={x} cy="60" r="13" />
			<rect
				class="t soft c{[1, 7, 4, 6][i]}"
				x={x - 16}
				y="84"
				width="32"
				height="6"
				rx="3"
				style:opacity={p > i ? 1 : 0}
			/>
		{/each}
	{:else if chapter === 'skills'}
		<!-- you type /, the menu lists skills, you pick one, and its body joins the context -->
		<rect class="ink" x="24" y="12" width="192" height="22" rx="5" />
		<text class="label" x="33" y="27">/</text>
		<rect
			class="t fill"
			x="44"
			y="19"
			width="36"
			height="8"
			rx="4"
			style:opacity={p >= 2 ? 1 : 0}
		/>
		<g
			class="t otop"
			style:opacity={p >= 1 ? 1 : 0}
			style:transform={p >= 1 ? 'none' : 'scaleY(0.2)'}
		>
			<rect class="ink" x="24" y="40" width="104" height="66" rx="5" />
			{#each range(3) as i (i)}
				<rect
					class="t {p >= 2 && i === 1 ? 'fill' : 'soft'}"
					x="32"
					y={49 + i * 18}
					width="88"
					height="12"
					rx="3"
				/>
			{/each}
		</g>
		<g class="t" style:opacity={p >= 3 ? 1 : 0} style:transform={tr(p >= 3 ? 0 : -24)}>
			<rect class="ink lit" x="138" y="40" width="78" height="66" rx="5" />
			{#each range(4) as i (i)}
				<rect
					class="soft c2"
					x="146"
					y={50 + i * 13}
					width={[58, 44, 52, 34][i]}
					height="6"
					rx="3"
				/>
			{/each}
		</g>
	{:else if chapter === 'subagents'}
		<!-- a subagent works in its own window; only a short summary comes back to yours -->
		<rect class="ink" x="20" y="12" width="200" height="24" rx="5" />
		<rect class="fill" x="25" y="17" width="64" height="14" rx="3" />
		<path
			class="t line wire"
			pathLength="1"
			d="M60,36V80H110"
			style:stroke-dashoffset={p >= 1 ? 0 : 1}
		/>
		<rect
			class="t ink"
			x="110"
			y="56"
			width="110"
			height="52"
			rx="5"
			style:opacity={p >= 1 ? 1 : 0}
		/>
		{#each range(6) as i (i)}
			<rect
				class="t soft c7"
				x={116 + (i % 3) * 33}
				y={62 + Math.floor(i / 3) * 22}
				width="30"
				height="18"
				rx="3"
				style:opacity={p >= 2 ? 1 : 0}
				style:transition-delay="{i * 50}ms"
			/>
		{/each}
		<path
			class="t line wire c6"
			pathLength="1"
			d="M165,56V36"
			style:stroke-dashoffset={p >= 3 ? 0 : 1}
		/>
		<rect
			class="t fill c6 oc"
			x="92"
			y="17"
			width="18"
			height="14"
			rx="3"
			style:opacity={p >= 3 ? 1 : 0}
			style:transform={p >= 3 ? 'none' : 'scale(0.3)'}
		/>
	{:else if chapter === 'hooks'}
		<!-- a hook sits in the path of every tool call: one call passes, the next is blocked -->
		<path class="axis" d="M20,44H220M20,80H220" />
		<rect class="ink" x="112" y="28" width="16" height="68" rx="4" />
		<path class="line c4" d="M120,36V88" />
		<circle
			class="t dot"
			class:c6={p >= 2}
			cx="28"
			cy="44"
			r="7"
			style:opacity={p >= 1 ? 1 : 0}
			style:transform={tr(p >= 2 ? 170 : 0)}
		/>
		<circle
			class="t dot"
			class:bad={p >= 4}
			cx="28"
			cy="80"
			r="7"
			style:opacity={p >= 3 ? 1 : 0}
			style:transform={tr(p >= 4 ? 70 : 0)}
		/>
	{:else if chapter === 'mcp'}
		<!-- Claude connects to MCP servers; each server's tools show up as tools Claude can call -->
		<rect class="ink" x="20" y="38" width="64" height="44" rx="6" />
		<circle class="fill" cx="52" cy="60" r="9" />
		{#each range(2) as s (s)}
			{@const y = s ? 70 : 14}
			<path
				class="t line wire c{s ? 3 : 7}"
				pathLength="1"
				d="M84,60C122,60 122,{y + 18} 156,{y + 18}"
				style:stroke-dashoffset={p > s ? 0 : 1}
			/>
			<rect class="ink" x="156" {y} width="64" height="36" rx="5" />
			{#each range(2) as t (t)}
				<rect
					class="t fill c{s ? 3 : 7} oc"
					x={164 + t * 26}
					y={y + 12}
					width="22"
					height="12"
					rx="3"
					style:opacity={p > s ? 1 : 0}
					style:transform={p > s ? 'none' : 'scale(0.3)'}
				/>
			{/each}
		{/each}
	{:else if chapter === 'plugins'}
		<!-- one plugin in the repo reaches every teammate's machine with its skill, agent and server -->
		<rect class="fill" x="96" y="8" width="48" height="34" rx="5" />
		<path class="line" style="stroke: var(--surface)" d="M96,22H144M120,8V22" />
		{#each range(2) as m (m)}
			{@const x = m ? 144 : 24}
			<path
				class="t line wire"
				pathLength="1"
				d="M120,42V56H{x + 36}V72"
				style:stroke-dashoffset={p >= 1 ? 0 : 1}
			/>
			<rect class="ink" {x} y="72" width="72" height="38" rx="5" />
			{#each range(3) as c (c)}
				<rect
					class="t fill oc c{[2, 7, 3][c]}"
					x={x + 8 + c * 20}
					y="84"
					width="16"
					height="14"
					rx="3"
					style:opacity={p >= 2 + (c > 0 ? 1 : 0) ? 1 : 0}
					style:transform={p >= 2 + (c > 0 ? 1 : 0) ? 'none' : 'scale(0.3)'}
					style:transition-delay="{c * 60}ms"
				/>
			{/each}
		{/each}
	{:else if chapter === 'automation'}
		<!-- at night a clock starts claude -p: steps run with nobody at the keyboard, and JSON comes out -->
		<circle class="ink" cx="44" cy="46" r="24" />
		<path class="line" d="M44,46V32" />
		<path
			class="t line c2"
			d="M44,46H58"
			style="transform-box: view-box; transform-origin: 44px 46px"
			style:transform="rotate({(p - 4) * 90}deg)"
		/>
		<rect class="ink" x="90" y="12" width="130" height="62" rx="6" />
		{#each range(3) as i (i)}
			{@const on = p > i}
			<g class="t" style:opacity={on ? 1 : 0} style:transform={tr(on ? 0 : -8)}>
				<circle class="dot {i === 2 ? 'bad' : 'c6'}" cx="102" cy={28 + i * 16} r="4" />
				<rect class="soft" x="112" y={25 + i * 16} width={[92, 70, 82][i]} height="6" rx="3" />
			</g>
		{/each}
		<g class="t" style:opacity={p >= 4 ? 1 : 0} style:transform={tr(0, p >= 4 ? 0 : -10)}>
			<rect class="ink lit" x="150" y="82" width="70" height="28" rx="5" />
			<text class="label" x="160" y="101">{'{ }'}</text>
			<rect class="soft c2" x="184" y="93" width="28" height="6" rx="3" />
		</g>
	{/if}
</svg>
