// Headless-Chrome helper for checking UI changes (macOS Chrome path).
// Usage: node scripts/screenshot.mjs <url> <out.png> "<js run in the page>" [waitMs]
// Env: CDP_PORT (default 9333), H = window height. The script runs inside an async function, so it may use await and must return a value.
const PORT = process.env.CDP_PORT ?? '9333';
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
const [url, out, script = '', wait = '1500'] = process.argv.slice(2);
const chrome = spawn(
	'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
	[
		'--headless=new',
		'--disable-gpu',
		'--hide-scrollbars',
		`--remote-debugging-port=${PORT}`,
		`--window-size=${process.env.W ?? 1300},${process.env.H ?? 1100}`,
		`--user-data-dir=${process.env.TMPDIR}/cdp-profile-${PORT}`,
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
const logs = [];
ws.onmessage = (m) => {
	const msg = JSON.parse(m.data);
	if (msg.id && pending.has(msg.id)) {
		pending.get(msg.id)(msg);
		pending.delete(msg.id);
	}
	if (msg.method === 'Runtime.consoleAPICalled')
		logs.push(
			msg.params.type + ': ' + msg.params.args.map((a) => a.value ?? a.description).join(' ')
		);
	if (msg.method === 'Runtime.exceptionThrown')
		logs.push(
			'EXCEPTION: ' +
				JSON.stringify(
					msg.params.exceptionDetails.exception?.description ?? msg.params.exceptionDetails.text
				)
		);
};
const send = (method, params = {}) =>
	new Promise((r) => {
		const i = ++id;
		pending.set(i, r);
		ws.send(JSON.stringify({ id: i, method, params }));
	});
await send('Runtime.enable');
await send('Page.enable');
// The profile persists between runs; without this, a rebuilt site can be checked against stale CSS.
await send('Network.enable');
await send('Network.setCacheDisabled', { cacheDisabled: true });
await send('Page.navigate', { url });
await sleep(2000);
if (script) {
	const res = await send('Runtime.evaluate', {
		expression: `(async () => { ${script} })()`,
		awaitPromise: true,
		returnByValue: true
	});
	console.log('result:', JSON.stringify(res.result?.result?.value ?? res.result));
}
// HOVER="x,y" moves the mouse there after the script ran, e.g. to trigger :hover animations.
if (process.env.HOVER) {
	const [x, y] = process.env.HOVER.split(',').map(Number);
	await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
}
await sleep(Number(wait));
const shot = await send('Page.captureScreenshot', { format: 'png' });
writeFileSync(out, Buffer.from(shot.result.data, 'base64'));
console.log(logs.length ? logs.join('\n') : 'no console output');
ws.close();
chrome.kill();
