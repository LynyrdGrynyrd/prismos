'use client';

import { Moon, Sun } from 'lucide-react';
import { useTheme } from 'next-themes';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardHeader } from '@/shared/ui/card';
import { SectionHeader } from '@/shared/components/SectionHeader';

export function DisplayTab() {
  const { resolvedTheme, setTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';

  return (
    <Card>
      <CardHeader>
        <SectionHeader id="display-theme" title="Theme" className="mb-0" />
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Toggle buttons: the theme in use is pressed, not only filled (C-14). */}
        <div role="group" aria-labelledby="display-theme" className="flex items-center gap-4">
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
