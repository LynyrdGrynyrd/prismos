'use client';

import { Moon, Sun } from 'lucide-react';
import { useTheme } from 'next-themes';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';

export function DisplayTab() {
  const { resolvedTheme, setTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';

  return (
    <Card>
      <CardHeader>
        <CardTitle>Theme</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Toggle buttons: the theme in use is pressed, not only filled (C-14). */}
        <div role="group" aria-label="Theme" className="flex items-center gap-4">
          <Button
            variant={isDark ? 'outline' : 'default'}
            size="sm"
            aria-pressed={!isDark}
            onClick={() => setTheme('light')}
          >
            <Sun className="mr-2 h-4 w-4" />
            Light
          </Button>
          <Button
            variant={isDark ? 'default' : 'outline'}
            size="sm"
            aria-pressed={isDark}
            onClick={() => setTheme('dark')}
          >
            <Moon className="mr-2 h-4 w-4" />
            Dark
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
