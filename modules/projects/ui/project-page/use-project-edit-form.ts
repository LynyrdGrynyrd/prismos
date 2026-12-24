import { useEffect, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useForm } from 'react-hook-form';
import type { Patch } from '@/shared/lib/patch';
import {
  capProjectName,
  type PrismProject,
  type PrismProjectStatus,
  type StageGateStage,
  type PrismStakeholder,
  type PrismTeamMember,
  type InnovationType,
  type ProcessVariant,
  type TrackType,
  type ScaleUpStage,
  type EndMarket,
  type SustainabilityAttribute,
  type LcaStatus,
  type MarketNewness,
  type TechnologyNewness,
} from '@/modules/projects/model/prism-project';
import { plannedGateDates } from '@/modules/projects/model/planned-gates';

/** The planned date of each gate; the key is a word, since the form reads a numeric one as a list index. */
type GateDates = Record<`gate${1 | 2 | 3 | 4 | 5}`, string>;

export interface EditFormValues {
  name: string;
  description: string;
  stage: StageGateStage;
  status: PrismProjectStatus;
  innovationType: InnovationType;
  processVariant: ProcessVariant;
  trackType: TrackType;
  technologyNewness?: TechnologyNewness | undefined;
  marketNewness?: MarketNewness | undefined;
  trl?: number | undefined;
  mrl?: number | undefined;
  scaleUpStage?: ScaleUpStage | undefined;
  sponsor: string;
  lead: string;
  teamMembers: PrismTeamMember[];
  stakeholders: PrismStakeholder[];
  startDate: string;
  nextGateDate: string;
  targetLaunchDate: string;
  gateDates: GateDates;
  endMarkets: EndMarket[];
  sustainability: SustainabilityAttribute[];
  lcaStatus?: LcaStatus | undefined;
  okrIds: string[];
  keyResultIds: string[];
  vocEvidenceNotes: string;
}

function editValues(project: PrismProject): EditFormValues {
  const planned = project.projectedGateDates ?? {};
  return {
    name: capProjectName(project.name),
    description: project.description,
    stage: project.stage,
    status: project.status,
    innovationType: project.innovationType,
    processVariant: project.processVariant,
    trackType: project.trackType,
    technologyNewness: project.technologyNewness,
    marketNewness: project.marketNewness,
    trl: project.trl,
    mrl: project.mrl,
    scaleUpStage: project.scaleUpStage,
    sponsor: project.sponsor,
    lead: project.lead,
    teamMembers: project.teamMembers,
    stakeholders: project.stakeholders,
    startDate: project.startDate ?? '',
    nextGateDate: project.nextGateDate ?? '',
    targetLaunchDate: project.targetLaunchDate ?? '',
    gateDates: {
      gate1: planned['1'] ?? '',
      gate2: planned['2'] ?? '',
      gate3: planned['3'] ?? '',
      gate4: planned['4'] ?? '',
      gate5: planned['5'] ?? '',
    },
    endMarkets: project.endMarkets ?? [],
    sustainability: project.sustainability ?? [],
    lcaStatus: project.lcaStatus,
    okrIds: project.okrIds ?? [],
    keyResultIds: project.keyResultIds ?? [],
    vocEvidenceNotes: project.vocEvidenceNotes ?? '',
  };
}

/** The edit form's values as the project stores them; what was emptied saves as not set. */
export function projectPatch(values: EditFormValues, project: Pick<PrismProject, 'projectedGateDates'>): Patch<PrismProject> {
  const { gate1, gate2, gate3, gate4, gate5 } = values.gateDates;
  return {
    name: values.name.trim(),
    description: values.description,
    stage: values.stage,
    status: values.status,
    innovationType: values.innovationType,
    processVariant: values.processVariant,
    trackType: values.trackType,
    technologyNewness: values.technologyNewness,
    marketNewness: values.marketNewness,
    trl: values.trl,
    mrl: values.mrl,
    scaleUpStage: values.scaleUpStage,
    sponsor: values.sponsor.trim(),
    lead: values.lead.trim(),
    // A row nobody named is a row added by mistake.
    teamMembers: values.teamMembers.filter((member) => member.name.trim() !== ''),
    stakeholders: values.stakeholders.filter((stakeholder) => stakeholder.name.trim() !== ''),
    startDate: values.startDate || undefined,
    nextGateDate: values.nextGateDate || undefined,
    targetLaunchDate: values.targetLaunchDate || undefined,
    projectedGateDates: plannedGateDates(project.projectedGateDates, { 1: gate1, 2: gate2, 3: gate3, 4: gate4, 5: gate5 }, values),
    endMarkets: values.endMarkets.length > 0 ? values.endMarkets : undefined,
    sustainability: values.sustainability.length > 0 ? values.sustainability : undefined,
    lcaStatus: values.lcaStatus,
    okrIds: values.okrIds.length > 0 ? values.okrIds : undefined,
    keyResultIds: values.keyResultIds.length > 0 ? values.keyResultIds : undefined,
    vocEvidenceNotes: values.vocEvidenceNotes.trim() || undefined,
  };
}

/**
 * The project page's edit form and its mode. `startEditing` resets the form from the project and
 * opens it in one render, at the field asked for; a link with `?edit=<field>` (`editHref`,
 * ../edit-link.ts) opens the page that way. `openedWith` gives the values the form opened with, so a
 * save sends only what changed. `stopEditing` closes it and gives focus back to the Edit button, which takes
 * `editButtonRef`. Leaving with unsaved changes asks the browser to warn, and an in-app link sets
 * `leaveTo` instead of going, for the page to confirm with `leave` or `stay`.
 */
export function useProjectEditForm(project: PrismProject | undefined, canEdit: boolean) {
  const router = useRouter();
  const requested = useSearchParams().get('edit');
  const [isEditing, setIsEditing] = useState(requested !== null && canEdit);
  const [field, setField] = useState(requested || 'name');
  const [leaveTo, setLeaveTo] = useState<string | null>(null);
  const focusEditButton = useRef(false);
  const form = useForm<EditFormValues>({ defaultValues: project ? editValues(project) : {} });

  const opened = useRef(project ? editValues(project) : null);
  const openedWith = () => opened.current ?? form.getValues();

  const startEditing = (at = 'name') => {
    if (project) {
      opened.current = editValues(project);
      form.reset(opened.current);
    }
    setField(at);
    setIsEditing(true);
  };
  const stopEditing = () => {
    focusEditButton.current = true;
    setIsEditing(false);
  };
  const editButtonRef = (button: HTMLButtonElement | null) => {
    if (!button || !focusEditButton.current) return;
    focusEditButton.current = false;
    button.focus();
  };

  // The request is spent once the form is open: a reload or Back shows the project.
  useEffect(() => {
    if (requested !== null) window.history.replaceState(null, '', window.location.pathname);
  }, [requested]);

  useEffect(() => {
    if (!isEditing) return;
    const control = document.getElementById(`edit-${field}`) ?? document.getElementById('edit-name');
    control?.focus({ preventScroll: true });
    control?.scrollIntoView?.({ block: 'center' });
  }, [isEditing, field]);

  const isDirty = form.formState.isDirty;
  useEffect(() => {
    if (!isEditing || !isDirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    // In-app links (the project tabs, the sidebar) change the page without unloading it. Capture
    // runs before React's handlers, so the link's own navigation never starts.
    const onClick = (event: MouseEvent) => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target instanceof Element ? event.target.closest('a') : null;
      if (!link || !link.hasAttribute('href') || (link.target && link.target !== '_self')) return;
      const url = new URL(link.href);
      if (url.origin !== window.location.origin || url.pathname === window.location.pathname) return;
      event.preventDefault();
      event.stopPropagation();
      setLeaveTo(url.pathname + url.search + url.hash);
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    document.addEventListener('click', onClick, true);
    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload);
      document.removeEventListener('click', onClick, true);
    };
  }, [isEditing, isDirty]);

  const leave = () => {
    if (leaveTo === null) return;
    setLeaveTo(null);
    setIsEditing(false);
    router.push(leaveTo);
  };
  const stay = () => setLeaveTo(null);

  return { form, openedWith, isEditing, startEditing, stopEditing, editButtonRef, leaveTo, leave, stay };
}
