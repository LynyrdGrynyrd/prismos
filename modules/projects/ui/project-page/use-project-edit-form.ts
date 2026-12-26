import { useEffect, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { useStore } from '@/composition/store';
import { useUnloadWarning } from '@/shared/hooks/use-unload-warning';
import { changesBetween, mergeEdits, type Patch } from '@/shared/lib/patch';
import {
  capProjectName,
  PrismProjectSchema,
  type PrismProject,
  type PrismProjectStatus,
  type KillReason,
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
import { flushQueuedPrismProjectWrites, onProjectSaveRefused, refusalText, undoProjectEdits, type RefusedProjectSave } from '@/modules/projects/state';

/** The planned date of each gate; the key is a word, since the form reads a numeric one as a list index. */
type GateDates = Record<`gate${1 | 2 | 3 | 4 | 5}`, string>;

export interface EditFormValues {
  name: string;
  description: string;
  stage: StageGateStage;
  status: PrismProjectStatus;
  killReason?: KillReason | undefined;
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
    killReason: project.killReason,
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
function projectPatch(values: EditFormValues, project: Pick<PrismProject, 'projectedGateDates'>): Patch<PrismProject> {
  const { gate1, gate2, gate3, gate4, gate5 } = values.gateDates;
  return {
    name: values.name.trim(),
    description: values.description,
    stage: values.stage,
    status: values.status,
    killReason: values.killReason,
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

/** Why a save was refused, shown over the form, which stays as typed. */
export interface RefusedEdit {
  reason: string;
  /** The fields someone else changed too, and the project as they left it. */
  clash?: { fields: (keyof EditFormValues)[]; theirs: EditFormValues };
  /** Signing in again, in another tab, lets the next save through. */
  signedOut?: boolean;
}

const PROJECT_FIELDS = Object.keys(PrismProjectSchema.shape) as (keyof PrismProject)[];

/** Saves that meet someone else's change are made again on theirs this often before giving up. */
const MERGE_TRIES = 3;

/**
 * The project page's edit form and its mode. `startEditing` resets the form from the project and
 * opens it in one render, at the field asked for; a link with `?edit=<field>` (`editHref`,
 * ../edit-link.ts) opens the page that way. `openedWith` gives the values the form opened with, so a
 * save sends only what changed. `onSave` closes the form once the save is stored; a refused one leaves
 * it as typed, with the reason in `refused`. `stopEditing` closes it and gives focus back to the Edit
 * button, which takes `editButtonRef`. Leaving with unsaved changes asks the browser to warn, and an
 * in-app link sets `leaveTo` instead of going, for the page to confirm with `leave` or `stay`.
 */
export function useProjectEditForm(project: PrismProject | undefined, canEdit: boolean) {
  const router = useRouter();
  const requested = useSearchParams().get('edit');
  const [isEditing, setIsEditing] = useState(requested !== null && canEdit);
  const [field, setField] = useState(requested || 'name');
  const [leaveTo, setLeaveTo] = useState<string | null>(null);
  const focusEditButton = useRef(false);
  const form = useForm<EditFormValues>({ defaultValues: project ? editValues(project) : {} });

  const [refused, setRefused] = useState<RefusedEdit | null>(null);
  const saving = useRef(false);
  const updatePrismProject = useStore((state) => state.updatePrismProject);

  const opened = useRef(project ? editValues(project) : null);
  const openedWith = () => opened.current ?? form.getValues();

  /** Brings what was saved elsewhere since into the form, and says why the two do not go together. */
  const takeIn = (stored: PrismProject): RefusedEdit | undefined => {
    const theirs = editValues(stored);
    const { merged, clashes } = mergeEdits(openedWith(), form.getValues(), theirs);
    opened.current = theirs;
    // The form drops the reason as the status leaves Killed, so one here means that they brought the project back.
    const broughtBack = merged.status !== 'killed' && merged.killReason !== theirs.killReason;
    if (broughtBack) merged.killReason = undefined;
    // What is not theirs is still an unsaved change.
    form.reset(theirs);
    form.reset(merged, { keepDefaultValues: true });
    if (broughtBack) {
      const fields = clashes.filter((name) => name !== 'killReason' && name !== 'status');
      return { reason: 'Not saved: someone else brought this project back, so it has no reason for a Kill. Save again to store the rest.', clash: { fields: ['status', ...fields], theirs } };
    }
    if (clashes.length === 0) return undefined;
    return { reason: 'Not saved: someone else changed the same fields while you were editing. This is their version; save again to replace it with yours.', clash: { fields: clashes, theirs } };
  };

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
    setRefused(null);
    setIsEditing(false);
  };

  /**
   * Saves the form over the project as this page has it now: 'gone' when it was deleted (the page and
   * its toast say so), 'newer' when someone else saved it first, and theirs is in the store, 'typing'
   * when it was saved without what was typed meanwhile.
   */
  const trySave = async (id: string): Promise<'saved' | 'typing' | 'gone' | 'newer' | RefusedEdit> => {
    const find = () => useStore.getState().prismProjects.find((p) => p.id === id);
    const stored = find();
    if (!stored) return 'gone';
    const mismatch = takeIn(stored);
    if (mismatch) return mismatch;
    const changes = changesBetween(projectPatch(openedWith(), stored), projectPatch(form.getValues(), stored));
    const sent = JSON.stringify(form.getValues());
    let refusal: RefusedProjectSave | undefined;
    // The form keeps the text and says why, so no toast says that the change was undone.
    const stopHearing = onProjectSaveRefused(id, (heard) => {
      refusal = heard;
      return PROJECT_FIELDS;
    });
    updatePrismProject(id, changes);
    const refusedHere = Object.keys(changes).length > 0 && find() === stored;
    const saved = !refusedHere && (await flushQueuedPrismProjectWrites());
    stopHearing();
    if (refusedHere) return { reason: 'Not saved: the process does not allow that stage or track.' };
    const now = find();
    if (!now) return 'gone';
    if (saved) {
      if (JSON.stringify(form.getValues()) === sent) return 'saved';
      opened.current = editValues(now);
      return 'typing';
    }
    if (refusal?.theirs) return 'newer';
    // The page keeps other edits when the saved data was cleared. This one is still in the form, and
    // kept twice it would look saved to the next try.
    if (refusal?.stillShown) undoProjectEdits(id);
    return { reason: refusalText(refusal?.error, `“${stored.name}”`, 'kept'), signedOut: refusal?.status === 401 };
  };

  const save = async () => {
    if (!project || saving.current) return;
    saving.current = true;
    setRefused(null);
    let outcome = await trySave(project.id);
    for (let tries = 1; outcome === 'newer' && tries < MERGE_TRIES; tries++) outcome = await trySave(project.id);
    saving.current = false;
    if (outcome === 'gone') return;
    if (outcome === 'saved') stopEditing();
    if (outcome === 'saved' || outcome === 'typing') toast.success('Project updated');
    else setRefused(outcome === 'newer' ? { reason: 'Not saved: someone else is changing this project too. Save again.' } : outcome);
  };
  const onSave = () => void form.handleSubmit(save)();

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
  useUnloadWarning(isEditing && isDirty);
  useEffect(() => {
    if (!isEditing || !isDirty) return;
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
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, [isEditing, isDirty]);

  const leave = () => {
    if (leaveTo === null) return;
    setLeaveTo(null);
    setIsEditing(false);
    router.push(leaveTo);
  };
  const stay = () => setLeaveTo(null);

  return { form, onSave, refused, isEditing, startEditing, stopEditing, editButtonRef, leaveTo, leave, stay };
}
