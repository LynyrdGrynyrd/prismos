'use client';

import { ArrowLeft, Bot, Sparkles } from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';

interface PrismScoringHeaderProps {
  onAddAiRater: () => void;
  onGeneratePrompt: () => void;
  projectName: string;
}

export function PrismScoringHeader({
  onAddAiRater,
  onGeneratePrompt,
  projectName,
}: PrismScoringHeaderProps) {
  return (
    <div className="flex items-center gap-4 flex-wrap">
      <Button asChild variant="ghost" size="sm">
        <Link href="/pipeline">
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back
        </Link>
      </Button>
      <div className="flex-1 min-w-0">
        <h1 className="text-xl font-bold truncate">{projectName}</h1>
        <p className="text-sm text-muted-foreground">PRISM Scoring</p>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <Button
          variant="outline"
          size="sm"
          onClick={onAddAiRater}
          className="font-normal"
        >
          <Bot className="mr-2 h-4 w-4" />
          Add AI Rater
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={onGeneratePrompt}
          className="font-normal"
        >
          <Sparkles className="mr-2 h-4 w-4" />
          Generate AI Prompt
        </Button>
      </div>
    </div>
  );
}
