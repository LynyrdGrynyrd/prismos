'use client';

import { ExternalLink, Info } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { APP_VERSION } from './settings-constants';

export function AboutTab() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>About PrismOS</CardTitle>
        <CardDescription>
          Open-source innovation portfolio management.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-3 text-sm">
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">Version</span>
            <Badge variant="secondary">{APP_VERSION}</Badge>
          </div>
          <Separator />
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">License</span>
            <span>MIT</span>
          </div>
          <Separator />
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">Framework Author</span>
            <span>Robert G. Cooper</span>
          </div>
          <Separator />
          <div className="space-y-1">
            <p className="text-muted-foreground">Attribution</p>
            <p className="text-xs leading-relaxed">
              PrismOS implements frameworks from Bob Cooper&apos;s published research on
              product innovation management. PRISM, ECV, Strategic Buckets, and related
              models are based on Cooper (2019-2025). &quot;Stage-Gate&quot; is a registered
              trademark of Stage-Gate International.
            </p>
          </div>
          <Separator />
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">Source Code</span>
            <a
              href="https://github.com/LynyrdGrynyrd/prismos"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-sm font-medium text-navy-800 underline hover:no-underline dark:text-slate-300"
            >
              GitHub
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>

        <div className="mt-4 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs dark:border-amber-800 dark:bg-amber-950">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
          <p className="text-amber-800 dark:text-amber-200">
            Ps approximation based on published validation data (Cooper, 2025).
            The exact algorithm was not disclosed.
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
