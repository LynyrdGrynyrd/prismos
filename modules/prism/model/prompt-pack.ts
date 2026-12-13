import type { PrismProject, Stage1Step } from '@/modules/projects/model';
import { formatProjectContext, formatReviewedFindings } from './prompt-generator';

export const STAGE1_PROMPT_VERSION = 'stage1/1';

const SIMULATED_VOC =
  'These findings are simulated. They must be verified by humans with real customers before the team relies on them. Say so at the top of your answer.';

/**
 * One Stage 1 research task as a prompt for any AI: Table 1's description of the task, the
 * project, and the findings the team has reviewed so far. It ends after the one task, as Cooper's
 * agent "pauses and awaits the team's review and challenges before proceeding to the next task".
 * Customer voice findings are marked simulated: Cooper and Brem say VoC results "must be verified
 * by humans".
 *
 * @see Cooper, R.G. & Brem, A.M. (2026). "Stage-Gate Agentic: Reinventing New Product Development
 * with Artificial Intelligence." Product Development Institute, Table 1.
 */
export function generateStage1Prompt(project: PrismProject, step: Stage1Step): string {
  const earlier = formatReviewedFindings(project, step.id);

  return `Prompt version: ${STAGE1_PROMPT_VERSION} (${step.label})

You are an NPD analyst doing one Stage 1 research task for the project below, as an AI agent does in Cooper and Brem's agentic stage-gate process (2026). The project team reviews and challenges your findings before the next task.

TASK: ${step.taskName} (Cooper & Brem 2026, Table 1, task ${step.task})
"${step.description}"

Research beyond the project brief. Cite a source for each fact you use (publisher or site, title, and link where there is one), and say which figures are your own estimates.
${step.id === 'customerVoice' ? `\n${SIMULATED_VOC}\n` : ''}
${formatProjectContext(project, { forAiScoring: true })}
${earlier ? `\nFINDINGS THE TEAM HAS REVIEWED\n==============================\n${earlier}\n` : ''}
Stop after this task.
`;
}
