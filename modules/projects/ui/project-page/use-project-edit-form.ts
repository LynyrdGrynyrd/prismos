import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import {
  capProjectName,
  type PrismProject,
  type PrismProjectStatus,
  type StageGateStage,
  type PrismTeamMember,
  type InnovationType,
  type ProcessVariant,
  type TrackType,
  type ScaleUpStage,
  type EndMarket,
  type SustainabilityAttribute,
  type LcaStatus,
} from '@/modules/projects/model/prism-project';

export const EDIT_FIELD_CLASS =
  'bg-warning/5 ring-1 ring-warning/30 rounded-md px-3 py-2';

export interface EditFormValues {
  name: string;
  description: string;
  stage: StageGateStage;
  status: PrismProjectStatus;
  innovationType: InnovationType;
  processVariant: ProcessVariant;
  trackType: TrackType;
  trl: number;
  mrl?: number | undefined;
  scaleUpStage?: ScaleUpStage | undefined;
  sponsor: string;
  lead: string;
  teamMembers: PrismTeamMember[];
  nextGateDate: string;
  targetLaunchDate: string;
  endMarkets: EndMarket[];
  sustainability: SustainabilityAttribute[];
  lcaStatus?: LcaStatus | undefined;
  okrIds: string[];
  keyResultIds: string[];
}

/** A text field that must hold more than spaces, as when adding a project (AddPrismProjectModal). */
export function required(message: string) {
  return { validate: (value: string) => value.trim() !== '' || message };
}

function editValues(project: PrismProject): EditFormValues {
  return {
    name: capProjectName(project.name),
    description: project.description,
    stage: project.stage,
    status: project.status,
    innovationType: project.innovationType,
    processVariant: project.processVariant,
    trackType: project.trackType,
    trl: project.trl,
    mrl: project.mrl,
    scaleUpStage: project.scaleUpStage,
    sponsor: project.sponsor,
    lead: project.lead,
    teamMembers: project.teamMembers,
    nextGateDate: project.nextGateDate ?? '',
    targetLaunchDate: project.targetLaunchDate ?? '',
    endMarkets: project.endMarkets ?? [],
    sustainability: project.sustainability ?? [],
    lcaStatus: project.lcaStatus,
    okrIds: project.okrIds ?? [],
    keyResultIds: project.keyResultIds ?? [],
  };
}

/**
 * The project page's edit form and its mode. `startEditing` resets the form from the project
 * and opens it in one render, and `openedWith` gives those values; `stopEditing` closes it and gives focus back to the Edit button,
 * which takes `editButtonRef`. Leaving with unsaved changes asks the browser to warn, and an
 * in-app link sets `leaveTo` instead of going, for the page to confirm with `leave` or `stay`.
 */
export function useProjectEditForm(project: PrismProject | undefined) {
  const router = useRouter();
  const [isEditing, setIsEditing] = useState(false);
  const [leaveTo, setLeaveTo] = useState<string | null>(null);
  const focusEditButton = useRef(false);
  const form = useForm<EditFormValues>({ defaultValues: project ? editValues(project) : {} });

  const opened = useRef<EditFormValues | null>(null);
  const openedWith = () => opened.current ?? form.getValues();

  const startEditing = () => {
    if (project) {
      opened.current = editValues(project);
      form.reset(opened.current);
    }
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
