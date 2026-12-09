'use client';

import { AlertTriangle } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';

interface Props {
  onOpenReview: () => void;
}

export function PostLaunchBanner({ onOpenReview }: Props) {
  return (
    <Alert className="border-amber-400 bg-amber-50 text-amber-900 dark:border-amber-600 dark:bg-amber-950 dark:text-amber-100">
      <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400" aria-hidden="true" />
      <AlertDescription className="flex items-center justify-between gap-4">
        <span>Post-launch review due.</span>
        <Button size="sm" onClick={onOpenReview} className="shrink-0">
          Complete Post-Launch Review
        </Button>
      </AlertDescription>
    </Alert>
  );
}
