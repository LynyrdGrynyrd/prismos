import { StatusBadge } from '@/shared/components/StatusBadge';
import { statusText, type KillReason, type PrismProjectStatus } from '@/modules/projects/model';
import { ELSEWHERE_ICON, PROJECT_STATUS_ICON, PROJECT_STATUS_TONE } from './status-tone';

/** A project's status as its word, its own icon and its tone. A killed one that was licensed or spun out says so. */
export function ProjectStatusBadge({ status, killReason, className }: { status: PrismProjectStatus; killReason?: KillReason | undefined; className?: string }) {
  const icon = (status === 'killed' && killReason && ELSEWHERE_ICON[killReason]) || PROJECT_STATUS_ICON[status];
  return (
    <StatusBadge tone={PROJECT_STATUS_TONE[status]} icon={icon} {...(className && { className })}>
      {statusText({ status, ...(killReason && { killReason }) })}
    </StatusBadge>
  );
}
