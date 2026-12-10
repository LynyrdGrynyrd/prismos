'use client';

import { Lightbulb } from 'lucide-react';
import { Button } from '@/shared/ui/button';

interface IdeasPageHeaderProps {
  onSubmitIdea: () => void;
}

export function IdeasPageHeader({ onSubmitIdea }: IdeasPageHeaderProps) {
  return (
    <div className="flex sm:justify-end">
      <Button onClick={onSubmitIdea}>
        <Lightbulb className="mr-2 h-4 w-4" aria-hidden="true" />
        Submit Idea
      </Button>
    </div>
  );
}
