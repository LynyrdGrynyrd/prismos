'use client';

import { createContext, useState, type ReactNode } from 'react';
import { Compass, PlusCircle, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import { useGuidedTour } from './GuidedTour';

/** Closes the welcome card. Composition's Explore Demo Data button calls it. */
export const WelcomeDismissContext = createContext<() => void>(() => {});

/**
 * First-visit empty-state quick actions shown on the dashboard when tourCompleted=false.
 * Offers three paths: Take a Tour, Explore Demo Data (a composition slot, since loading
 * data is composition's job), Create Your First Project.
 */
export function EmptyStateActions({ exploreDemo }: { exploreDemo?: ReactNode }) {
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
          </Button>

          <WelcomeDismissContext.Provider value={handleDismiss}>{exploreDemo}</WelcomeDismissContext.Provider>

          <Button
            variant="outline"
            className="h-auto flex-col gap-2 py-4"
            onClick={() => router.push('/pipeline')}
          >
            <PlusCircle className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
            <span className="font-medium">Create Your First Project</span>
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
