// The lesson's run: the command line as you edited it, against the fixed calls, through sim/headless.

import { runHeadless } from '#lib/sim/headless/run.ts';
import { answer, calls, env } from './examples.ts';

export const play = (command: string) => runHeadless({ command, calls, env, answer });
