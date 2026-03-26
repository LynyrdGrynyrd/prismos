'use client';

import { useState } from 'react';
import { Compass, Database, PlusCircle, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useGuidedTour } from './GuidedTour';

/**
 * First-visit empty-state quick actions shown on the dashboard when tourCompleted=false.
 * Offers three paths: Take a Tour, Explore Demo Data, Create Your First Project.
 */
export function EmptyStateActions() {
  const { startTour } = useGuidedTour();
  const router = useRouter();
  const [dismissed, setDismissed] = useState(() =>
    typeof window !== 'undefined' && localStorage.getItem('prismos-welcome-dismissed') === 'true'
  );

  const handleDismiss = () => {
    localStorage.setItem('prismos-welcome-dismissed', 'true');
    setDismissed(true);
  };

  if (dismissed) return null;

  return (
    <Card className="relative border-amber-200 bg-amber-50/50 dark:border-amber-800 dark:bg-amber-950/30">
      <button
        onClick={handleDismiss}
        className="absolute top-3 right-3 text-muted-foreground hover:text-foreground transition-colors"
        aria-label="Close welcome card"
      >
        <X className="h-5 w-5" />
      </button>
      <CardHeader className="pb-3">
        <CardTitle className="text-lg">Welcome to PrismOS</CardTitle>
        <CardDescription>
          Innovation portfolio management built on Bob Cooper&apos;s published frameworks.
          Pick a starting point below.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="grid gap-3 sm:grid-cols-3">
          <Button
            variant="outline"
            className="h-auto flex-col gap-2 py-4"
            onClick={startTour}
          >
            <Compass className="h-5 w-5 text-amber-600 dark:text-amber-400" />
            <span className="font-medium">Take a Tour</span>
            <span className="text-xs text-muted-foreground">5 steps, 2 minutes</span>
          </Button>

          <Button
            variant="outline"
            className="h-auto flex-col gap-2 py-4"
            onClick={() => {
              // Demo data is loaded by default on first visit — just scroll down
              handleDismiss();
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          >
            <Database className="h-5 w-5 text-navy-800 dark:text-slate-300" />
            <span className="font-medium">Explore Demo Data</span>
            <span className="text-xs text-muted-foreground">Cooper case studies</span>
          </Button>

          <Button
            variant="outline"
            className="h-auto flex-col gap-2 py-4"
            onClick={() => router.push('/pipeline')}
          >
            <PlusCircle className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
            <span className="font-medium">Create Your First Project</span>
            <span className="text-xs text-muted-foreground">Start from scratch</span>
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
