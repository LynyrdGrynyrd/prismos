'use client';

import { useState } from 'react';
import { AgentChanges } from '@/composition/agent-changes/AgentChanges';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/shared/ui/tabs';
import { tabLabels } from './settings-constants';
import { GateCriteriaSettings } from '@/modules/gates/ui/GateCriteriaSettings';
import { PortfolioSettingsTab } from '@/modules/portfolio/ui/PortfolioSettingsTab';
import { DataManagementTab } from '@/composition/data/ui/DataManagementTab';
import { DisplayTab } from './DisplayTab';
import { PrismRecalibrationTab } from '@/modules/prism/ui/PrismRecalibrationTab';
import { AboutTab } from './AboutTab';
import { AuditHistory } from './AuditHistory';
import { ApiTokensTab } from '@/platform/auth/ui/ApiTokensTab';
import { TeamTab } from '@/platform/auth/ui/TeamTab';
import { allows } from '@/platform/auth/permissions';
import { useStore } from '@/composition/store';

export function SettingsTabs() {
  // A signed-in role that manages users gets the Team tab; the API refuses everyone else
  // too. localStorage mode has no role and no team.
  const team = useStore((s) => s.viewerRole !== null && allows(s.viewerRole, 'manage:users'));
  // Every member may let a program read the portfolio for them, and change what their role may.
  const signedIn = useStore((s) => s.viewerRole !== null);
  const labels = [...tabLabels, ...(signedIn ? [['api', 'API'] as const] : []), ...(team ? [['team', 'Team'] as const] : [])];
  const [tab, setTab] = useState('portfolio');
  return (
    <div className="space-y-6">
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList aria-label="Settings sections" className="flex h-auto w-full flex-wrap justify-start gap-2 bg-transparent p-0">
          {labels.map(([value, label]) => (
            <TabsTrigger
              key={value}
              value={value}
              className="border bg-background font-semibold data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"
            >
              {label}
            </TabsTrigger>
          ))}
        </TabsList>

        {/* Kept mounted while hidden, so an unsaved edit survives a tab switch. */}
        <TabsContent value="portfolio" forceMount hidden={tab !== 'portfolio'} className="mt-6">
          <PortfolioSettingsTab />
        </TabsContent>

        <TabsContent value="gate-criteria" forceMount hidden={tab !== 'gate-criteria'} className="mt-6">
          <GateCriteriaSettings />
        </TabsContent>

        <TabsContent value="data" className="mt-6">
          <DataManagementTab />
        </TabsContent>

        <TabsContent value="display" className="mt-6">
          <DisplayTab />
        </TabsContent>

        <TabsContent value="recalibration" className="mt-6">
          <PrismRecalibrationTab />
        </TabsContent>

        <TabsContent value="about" className="mt-6">
          <AboutTab />
        </TabsContent>

        {signedIn && (
          <TabsContent value="api" className="mt-6 flex flex-col gap-8">
            <ApiTokensTab />
            <AgentChanges />
          </TabsContent>
        )}

        {team && (
          <TabsContent value="team" className="mt-6 flex flex-col gap-8">
            <TeamTab />
            <AuditHistory />
          </TabsContent>
        )}
      </Tabs>
    </div>
  );
}
