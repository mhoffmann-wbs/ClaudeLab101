// The lesson's workflow against every arrival, and its file, through sim/actions.

import { runAction, workflowYaml, type Workflow } from '#lib/sim/actions/action.ts';
import { arrivals } from './examples.ts';

export function play(w: Workflow) {
	return {
		yaml: workflowYaml(w),
		results: arrivals.map((a) => ({ ...a, result: runAction(w, a.event) }))
	};
}
