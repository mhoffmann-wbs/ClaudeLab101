// Multi-step tile animations: while the surrounding `.tile` is hovered or focused, `phase` counts
// 0 … count − 1 (one step every `step` ms), holds the last phase for `hold` ms and starts again.
// At rest, and with prefers-reduced-motion, `phase` is the last one: the finished picture.
// The art maps phases to classes/transforms; CSS transitions animate between them.
//
//   const art = new ArtPhases(() => 5);
//   <svg class="art" {@attach art.attach}> … class:hot={art.phase >= 2} …

export class ArtPhases {
	#count: () => number;
	#step: number;
	#hold: number;
	#playing = $state(false);
	#at = $state(0);

	constructor(count: () => number, { step = 750, hold = 1800 } = {}) {
		this.#count = count;
		this.#step = step;
		this.#hold = hold;
	}

	/** Current phase; the last one at rest. */
	get phase(): number {
		return this.#playing ? this.#at : this.#count() - 1;
	}

	/** True from phase `k` on (shorthand for `phase >= k`). */
	from = (k: number): boolean => this.phase >= k;

	/** Attachment for the art's root element: listens to its `.tile`. */
	attach = (node: Element) => {
		const tile = node.closest('.tile');
		if (!tile) return;
		const reduce = matchMedia('(prefers-reduced-motion: reduce)');
		let timer: ReturnType<typeof setTimeout> | undefined;

		const tick = () => {
			const last = this.#count() - 1;
			if (this.#at < last) {
				this.#at++;
				timer = setTimeout(tick, this.#at === last ? this.#hold : this.#step);
			} else {
				this.#at = 0;
				timer = setTimeout(tick, this.#step);
			}
		};
		const start = () => {
			if (reduce.matches || this.#playing) return;
			this.#at = 0;
			this.#playing = true;
			timer = setTimeout(tick, this.#step);
		};
		const stop = () => {
			clearTimeout(timer);
			this.#playing = false;
		};
		const blur = () => {
			if (!tile.matches(':hover')) stop();
		};
		const leave = () => {
			if (!tile.matches(':focus-visible')) stop();
		};

		tile.addEventListener('pointerenter', start);
		tile.addEventListener('pointerleave', leave);
		tile.addEventListener('focusin', start);
		tile.addEventListener('focusout', blur);
		return () => {
			stop();
			tile.removeEventListener('pointerenter', start);
			tile.removeEventListener('pointerleave', leave);
			tile.removeEventListener('focusin', start);
			tile.removeEventListener('focusout', blur);
		};
	};
}
