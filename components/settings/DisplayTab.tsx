'use client';

import { Moon, Sun } from 'lucide-react';
import { useTheme } from 'next-themes';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export function DisplayTab() {
  const { resolvedTheme, setTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';

  return (
    <Card>
      <CardHeader>
        <CardTitle>Theme</CardTitle>
        <CardDescription>Toggle between light and dark mode.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center gap-4">
          <Button
            variant={isDark ? 'outline' : 'default'}
            size="sm"
            onClick={() => setTheme('light')}
          >
            <Sun className="mr-2 h-4 w-4" />
            Light
          </Button>
          <Button
            variant={isDark ? 'default' : 'outline'}
            size="sm"
            onClick={() => setTheme('dark')}
          >
            <Moon className="mr-2 h-4 w-4" />
            Dark
          </Button>
        </div>
        <div
          className="rounded-lg border p-4 text-sm"
          aria-label="Theme preview"
        >
          <p className="font-medium">Preview</p>
          <p className="mt-1 text-muted-foreground">
            This card reflects the current theme. Toggle above to see the change.
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
