import { useEffect, useRef } from 'react';
import { AlertTriangle } from 'lucide-react';
import { getStageLabel, KILL_REASON_LABELS, PROCESS_VARIANT_LABELS, TRACK_TYPE_LABELS } from '@/modules/projects/model';
import { signInUrlForHere } from '@/platform/auth/sign-in-url';
import { formatDate, labelize, NO_VALUE } from '@/shared/lib/format-utils';
import { Alert, AlertDescription } from '@/shared/ui/alert';
import { Button } from '@/shared/ui/button';
import type { EditFormValues, RefusedEdit } from './use-project-edit-form';

const names = (people: readonly { name: string }[]) => people.map(({ name }) => name).join(', ');
const tags = (values: readonly string[]) => values.map(labelize).join(', ');
const code = (value: string | undefined) => value && labelize(value);
const day = (value: string) => value && formatDate(value);

/** Each field as the form names it, and its value as a person reads it. */
const FIELDS: Record<keyof EditFormValues, { label: string; text: (values: EditFormValues) => string | undefined }> = {
  name: { label: 'Project Name', text: (v) => v.name },
  description: { label: 'Description', text: (v) => v.description },
  stage: { label: 'Stage', text: (v) => getStageLabel(v.stage, v.processVariant) },
  status: { label: 'Status', text: (v) => code(v.status) },
  killReason: { label: 'Reason', text: (v) => v.killReason && KILL_REASON_LABELS[v.killReason] },
  innovationType: { label: 'Innovation type', text: (v) => code(v.innovationType) },
  processVariant: { label: 'Process variant', text: (v) => PROCESS_VARIANT_LABELS[v.processVariant] },
  trackType: { label: 'Track type', text: (v) => TRACK_TYPE_LABELS[v.trackType] },
  technologyNewness: { label: 'Technology newness', text: (v) => code(v.technologyNewness) },
  marketNewness: { label: 'Market newness', text: (v) => code(v.marketNewness) },
  trl: { label: 'TRL', text: (v) => v.trl?.toString() },
  mrl: { label: 'MRL', text: (v) => v.mrl?.toString() },
  scaleUpStage: { label: 'Scale-up stage', text: (v) => code(v.scaleUpStage) },
  sponsor: { label: 'Sponsor', text: (v) => v.sponsor },
  lead: { label: 'Lead', text: (v) => v.lead },
  teamMembers: { label: 'Team members', text: (v) => names(v.teamMembers) },
  stakeholders: { label: 'Stakeholders', text: (v) => names(v.stakeholders) },
  startDate: { label: 'Start Date', text: (v) => day(v.startDate) },
  nextGateDate: { label: 'Next Gate Review', text: (v) => day(v.nextGateDate) },
  targetLaunchDate: { label: 'Target Launch Date', text: (v) => day(v.targetLaunchDate) },
  gateDates: {
    label: 'Planned gate dates',
    text: (v) => Object.entries(v.gateDates).flatMap(([gate, date]) => (date ? [`Gate ${gate.slice(-1)}: ${formatDate(date)}`] : [])).join(', '),
  },
  endMarkets: { label: 'End markets', text: (v) => tags(v.endMarkets) },
  sustainability: { label: 'Sustainability', text: (v) => tags(v.sustainability) },
  lcaStatus: { label: 'LCA status', text: (v) => code(v.lcaStatus) },
  okrIds: { label: 'Objectives', text: (v) => String(v.okrIds.length) },
  keyResultIds: { label: 'Key results', text: (v) => String(v.keyResultIds.length) },
  vocEvidenceNotes: { label: 'Customer evidence', text: (v) => v.vocEvidenceNotes },
};

/** Why the edit was not saved, over the form that still holds it. It takes the focus: the Save button is at the other end of a long form. */
export function RefusedEditAlert({ refused: { reason, clash, signedOut } }: { refused: RefusedEdit }) {
  const alert = useRef<HTMLDivElement>(null);
  useEffect(() => alert.current?.focus(), [reason, clash]);

  return (
    <Alert ref={alert} variant="destructive" tabIndex={-1} className="scroll-mt-20 outline-hidden focus-visible:ring-2 focus-visible:ring-ring">
      <AlertTriangle className="h-4 w-4" aria-hidden="true" />
      <AlertDescription className="flex flex-col items-start gap-3">
        <span>{reason}</span>
        {clash && (
          <dl aria-label="Their version" className="grid gap-x-4 gap-y-1 text-foreground sm:grid-cols-[auto_1fr]">
            {clash.fields.map((field) => (
              <div key={field} className="contents">
                <dt className="font-medium">{FIELDS[field].label}</dt>
                <dd className="whitespace-pre-wrap wrap-anywhere">{FIELDS[field].text(clash.theirs) || NO_VALUE}</dd>
              </div>
            ))}
          </dl>
        )}
        {signedOut && (
          <Button size="sm" variant="outline" asChild>
            {/* Another tab, so what was typed here stays. */}
            <a href={signInUrlForHere().href} target="_blank" rel="noreferrer">
              Sign in
            </a>
          </Button>
        )}
      </AlertDescription>
    </Alert>
  );
}
