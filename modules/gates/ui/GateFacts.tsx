import { gateNumbers, gateValueNote } from '@/modules/gates/model/gate-numbers';
import { FIELD_LABELS, PS_DISCLAIMER, getCanvasCompletionStatus, hasBriefRequirements } from '@/modules/prism/model';
import { isProductProject, openRisksBySeverity, riskBand, type PrismProject } from '@/modules/projects/model';
import { STATUS_TONE } from '@/shared/components/status-tone';
import { cn } from '@/shared/lib/utils';
import { DueAssumptions } from './DueAssumptions';
import { SignalList } from './SignalList';
import { useGateMonitor } from './use-gate-monitor';

/** What the gate meeting looks at before it decides: the numbers, why the project is here, the open high risks, the assumptions due and a brief with gaps. */
export function GateFacts({ project, gate }: { project: PrismProject; gate: number }) {
  const note = gateValueNote(project, gate);
  // The list under the numbers says the untested assumptions by name.
  const agenda = (useGateMonitor(project)?.agenda ?? []).filter(({ kind }) => kind !== 'assumptions-untested');
  const highRisks = openRisksBySeverity(project.risks ?? []).filter((risk) => riskBand(risk) === 'high');
  const brief = getCanvasCompletionStatus(project, gate);
  const { danger, warning } = STATUS_TONE;
  return (
    <>
      <section aria-labelledby="gate-numbers-label" className="rounded-md border bg-muted/40 p-3">
        <p id="gate-numbers-label" className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          At Gate {gate}
        </p>
        <dl className="grid grid-cols-3 gap-x-4 gap-y-2">
          {gateNumbers(project, gate).map(({ term, value }) => (
            <div key={term}>
              <dt className="text-xs text-muted-foreground">{term}</dt>
              <dd className="font-semibold tabular-nums sm:text-lg">{value}</dd>
            </div>
          ))}
        </dl>
        {note && <p className="mt-2 text-sm">{note}</p>}
        {agenda.length > 0 && <SignalList items={agenda} label="Signals" className="mt-3 border-t pt-3 sm:grid sm:grid-cols-2 sm:gap-x-4" />}
        {isProductProject(project) && <p className="mt-2 text-xs italic text-muted-foreground">{PS_DISCLAIMER}</p>}
      </section>

      {highRisks.length > 0 && (
        <section aria-labelledby="gate-risks-label" className={cn('rounded-md border p-3', danger.callout)}>
          <p id="gate-risks-label" className={cn('mb-2 flex items-center gap-1 text-sm font-medium', danger.text)}>
            <danger.Icon aria-hidden="true" className="h-4 w-4 shrink-0" />
            {highRisks.length === 1 ? '1 open high risk' : `${highRisks.length} open high risks`}
          </p>
          <ul className="grid gap-1 text-sm">
            {highRisks.map((risk) => (
              <li key={risk.id}>
                {risk.title}
                {risk.owner && <span className="text-muted-foreground"> · {risk.owner}</span>}
              </li>
            ))}
          </ul>
        </section>
      )}

      <DueAssumptions project={project} gate={gate} />

      {hasBriefRequirements(brief) && !brief.complete && (
        <div role="status" className={cn('flex items-start gap-2 rounded-md border p-3 text-sm', warning.callout, warning.text)}>
          <warning.Icon aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <p className="font-medium">Project brief incomplete for Gate {gate}.</p>
            <p className="mt-0.5 text-xs">Missing: {brief.missing.map((f) => FIELD_LABELS[f.key]).join(', ')}.</p>
          </div>
        </div>
      )}
    </>
  );
}
