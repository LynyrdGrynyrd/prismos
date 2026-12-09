import { useEffect } from 'react';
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
  okrIds: string[];
}

/** The project page's edit form: reset from the project when editing starts, and a warning before leaving with unsaved changes. */
export function useProjectEditForm(project: PrismProject | undefined, isEditing: boolean) {
const form = useForm<EditFormValues>({
  defaultValues: project
    ? {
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
        okrIds: project.okrIds ?? [],
      }
    : {},
});

useEffect(() => {
  if (isEditing && project) {
    form.reset({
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
      okrIds: project.okrIds ?? [],
    });
  }
  // eslint-disable-next-line react-hooks/exhaustive-deps
}, [isEditing]);

const isDirty = form.formState.isDirty;
useEffect(() => {
  if (!isEditing || !isDirty) return;
  const handler = (e: BeforeUnloadEvent) => {
    e.preventDefault();
  };
  window.addEventListener('beforeunload', handler);
  return () => window.removeEventListener('beforeunload', handler);
}, [isEditing, isDirty]);

  return form;
}
