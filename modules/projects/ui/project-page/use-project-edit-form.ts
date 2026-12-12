import { useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import type {
  PrismProject,
  PrismProjectStatus,
  StageGateStage,
  PrismTeamMember,
  InnovationType,
  ProcessVariant,
  TrackType,
  ScaleUpStage,
  EndMarket,
  SustainabilityAttribute,
  LcaStatus,
} from '@/modules/projects/model/prism-project';

export const EDIT_FIELD_CLASS =
  'bg-amber-50/20 ring-1 ring-amber-200/50 rounded-md px-3 py-2 dark:bg-amber-950/10 dark:ring-amber-800/30';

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

function editValues(project: PrismProject): EditFormValues {
  return {
    name: project.name,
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
 * and opens it in one render; `stopEditing` closes it and gives focus back to the Edit button,
 * which takes `editButtonRef`. Leaving with unsaved changes asks the browser to warn.
 */
export function useProjectEditForm(project: PrismProject | undefined) {
  const [isEditing, setIsEditing] = useState(false);
  const focusEditButton = useRef(false);
  const form = useForm<EditFormValues>({ defaultValues: project ? editValues(project) : {} });

  const startEditing = () => {
    if (project) form.reset(editValues(project));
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
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [isEditing, isDirty]);

  return { form, isEditing, startEditing, stopEditing, editButtonRef };
}
