'use client';

import { Lightbulb } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface IdeasPageHeaderProps {
  onSubmitIdea: () => void;
}

export function IdeasPageHeader({ onSubmitIdea }: IdeasPageHeaderProps) {
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h1 className="text-2xl font-bold font-['Playfair_Display'] text-[#1e3a5f]">
          Ideas Pipeline
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Submit, review, and promote ideas to the project pipeline.
        </p>
      </div>
      <Button
        className="self-start bg-[#f59e0b] font-medium text-white hover:bg-[#f59e0b]/90 sm:self-auto"
        onClick={onSubmitIdea}
      >
        <Lightbulb className="mr-2 h-4 w-4" aria-hidden="true" />
        Submit Idea
      </Button>
    </div>
  );
}
