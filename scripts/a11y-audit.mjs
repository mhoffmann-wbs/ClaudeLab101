// Accessibility audit with axe-core (WCAG 2 A/AA + best practices) in headless Chrome.
// Usage: node scripts/a11y-audit.mjs <baseUrl> <light|dark> <paths...>  → JSON summary of violations
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
const [base, theme, ...paths] = process.argv.slice(2);
const axe = readFileSync(new URL('../node_modules/axe-core/axe.min.js', import.meta.url), 'utf8');
const PORT = 9540;
const chrome = spawn(
	'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
	[
		'--headless=new',
		'--disable-gpu',
		`--remote-debugging-port=${PORT}`,
		'--window-size=1300,1000',
		`--user-data-dir=${process.env.TMPDIR}/cdp-audit`,
		'about:blank'
	],
	{ stdio: 'ignore' }
);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let targets;
for (let i = 0; i < 50; i++) {
	try {
		targets = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json();
		break;
	} catch {
		await sleep(200);
	}
}
const ws = new WebSocket(targets.find((t) => t.type === 'page').webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0;
const pending = new Map();
ws.onmessage = (m) => {
	const msg = JSON.parse(m.data);
	if (msg.id && pending.has(msg.id)) {
		pending.get(msg.id)(msg);
		pending.delete(msg.id);
	}
};
const send = (method, params = {}) =>
	new Promise((r) => {
		const i = ++id;
		pending.set(i, r);
		ws.send(JSON.stringify({ id: i, method, params }));
	});
const evaluate = async (expr) =>
	(await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }))
		.result?.result?.value;
await send('Page.enable');
// The profile persists between runs; without this, a rebuilt site can be checked against stale CSS.
await send('Network.enable');
await send('Network.setCacheDisabled', { cacheDisabled: true });
const all = {};
for (const p of paths) {
	await send('Page.navigate', { url: base + p });
	await sleep(1800);
	if (theme === 'light' || theme === 'dark')
		await evaluate(`document.documentElement.dataset.theme='${theme}'`);
	await evaluate(`document.querySelectorAll('details').forEach(d => d.open = true)`);
	await sleep(300);
	await evaluate(axe);
	const v = await evaluate(
		`axe.run(document, { runOnly: ['wcag2a','wcag2aa','best-practice'] }).then(r => r.violations.map(v => ({ id: v.id, impact: v.impact, n: v.nodes.length, target: v.nodes.slice(0,2).map(n => n.target.join(' ')).join(' | '), summary: v.nodes[0]?.failureSummary?.split('\\n')[1] })))`
	);
	for (const x of v ?? []) {
		const key = x.id;
		all[key] ??= { impact: x.impact, pages: 0, nodes: 0, examples: [] };
		all[key].pages++;
		all[key].nodes += x.n;
		if (all[key].examples.length < 3)
			all[key].examples.push(`${p} → ${x.target} :: ${x.summary ?? ''}`);
	}
}
console.log(JSON.stringify(all, null, 1));
ws.close();
chrome.kill();
