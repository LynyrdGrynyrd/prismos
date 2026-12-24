import { StatusBadge } from '@/shared/components/StatusBadge';
import { labelize } from '@/shared/lib/format-utils';
import type { PrismProjectStatus } from '@/modules/projects/model';
import { PROJECT_STATUS_ICON, PROJECT_STATUS_TONE } from './status-tone';

/** A project's status as its word, its own icon and its tone. */
export function ProjectStatusBadge({ status, className }: { status: PrismProjectStatus; className?: string }) {
  return (
    <StatusBadge tone={PROJECT_STATUS_TONE[status]} icon={PROJECT_STATUS_ICON[status]} {...(className && { className })}>
      {labelize(status)}
    </StatusBadge>
  );
}
