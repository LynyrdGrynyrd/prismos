'use client';

import { AlertTriangle } from 'lucide-react';
import { Alert, AlertDescription } from '@/shared/ui/alert';
import { Button } from '@/shared/ui/button';

interface Props {
  onOpenReview: () => void;
}

export function PostLaunchBanner({ onOpenReview }: Props) {
  return (
    <Alert className="border-warning/40 bg-warning/10 text-warning">
      <AlertTriangle className="h-4 w-4 text-warning" aria-hidden="true" />
      <AlertDescription className="flex items-center justify-between gap-4">
        <span>Post-launch review due.</span>
        <Button size="sm" onClick={onOpenReview} className="shrink-0">
          Complete Post-Launch Review
        </Button>
      </AlertDescription>
    </Alert>
  );
}
