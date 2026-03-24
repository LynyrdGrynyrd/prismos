'use client';

import { Lock } from 'lucide-react';
import { cn } from '@/lib/utils';
import { BUILT_IN_TEMPLATES } from '@/types/stage-template';
import { useRole } from '@/lib/use-permission';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

const tabLabels = [
  ['profile', 'Profile'],
  ['stage-templates', 'Stage Templates'],
  ['ai-provider', 'AI Provider'],
  ['users-roles', 'Users & Roles'],
  ['report-presets', 'Report Presets'],
  ['portfolio-config', 'Portfolio Config'],
] as const;

const STAGE_DOT_CLASSES: Record<string, string> = {
  ideation: 'bg-violet-500',
  feasibility: 'bg-blue-500',
  development: 'bg-cyan-500',
  execution: 'bg-emerald-500',
  commercialization: 'bg-amber-500',
  completed: 'bg-slate-500',
  'on-hold': 'bg-rose-500',
  'pre-award': 'bg-violet-500',
  'award-active': 'bg-blue-500',
  reporting: 'bg-amber-500',
  closeout: 'bg-slate-500',
  application: 'bg-violet-500',
  cohort: 'bg-blue-500',
  pilot: 'bg-cyan-500',
  scale: 'bg-emerald-500',
  graduate: 'bg-slate-500',
};

function PlaceholderCard({ title, description }: { title: string; description: string }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
    </Card>
  );
}

export function SettingsTabs() {
  const role = useRole();

  if (role !== 'director') {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Settings</CardTitle>
          <CardDescription>This area is currently restricted to directors.</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  return (
    <Tabs defaultValue="stage-templates" className="space-y-6">
      <TabsList className="flex h-auto w-full flex-wrap justify-start gap-2 bg-transparent p-0">
        {tabLabels.map(([value, label]) => (
          <TabsTrigger key={value} value={value} className="border bg-background">
            {label}
          </TabsTrigger>
        ))}
      </TabsList>

      <TabsContent value="profile">
        <PlaceholderCard title="Profile" description="Profile settings arrive in a later phase." />
      </TabsContent>

      <TabsContent value="stage-templates" className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold">Stage Templates</h2>
            <p className="text-sm text-muted-foreground">
              Built-in templates available to the pipeline and portfolio views.
            </p>
          </div>
          <Button variant="outline">Create Custom Template</Button>
        </div>
        <div className="grid gap-4">
          {BUILT_IN_TEMPLATES.map((template) => (
            <Card key={template.id}>
              <CardHeader>
                <div className="flex items-center gap-2">
                  <CardTitle className="text-lg">{template.name}</CardTitle>
                  {template.isBuiltIn ? (
                    <Badge variant="secondary" className="gap-1">
                      <Lock className="size-3" />
                      Built-in
                    </Badge>
                  ) : null}
                </div>
                <CardDescription>{template.description}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm text-muted-foreground">{template.stages.length} stages</p>
                <div className="flex flex-wrap items-center gap-3">
                  {template.stages.map((stage) => (
                    <div key={stage.id} className="flex items-center gap-2 text-sm">
                      <span
                        className={cn(
                          'size-3 rounded-full',
                          STAGE_DOT_CLASSES[stage.id] ?? 'bg-slate-400',
                        )}
                      />
                      <span>{stage.name}</span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </TabsContent>

      <TabsContent value="ai-provider">
        <PlaceholderCard title="AI Provider" description="Provider configuration arrives in a later phase." />
      </TabsContent>

      <TabsContent value="users-roles">
        <PlaceholderCard title="Users & Roles" description="User and role management arrives in a later phase." />
      </TabsContent>

      <TabsContent value="report-presets">
        <PlaceholderCard title="Report Presets" description="Report presets arrive in a later phase." />
      </TabsContent>

      <TabsContent value="portfolio-config">
        <PlaceholderCard title="Portfolio Config" description="Portfolio configuration editing arrives in a later phase." />
      </TabsContent>
    </Tabs>
  );
}
