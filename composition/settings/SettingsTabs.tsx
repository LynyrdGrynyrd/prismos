'use client';

import { useState } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/shared/ui/tabs';
import { tabLabels } from './settings-constants';
import { PortfolioSettingsTab } from '@/modules/portfolio/ui/PortfolioSettingsTab';
import { DataManagementTab } from '@/composition/data/ui/DataManagementTab';
import { DisplayTab } from './DisplayTab';
import { PrismRecalibrationTab } from '@/modules/prism/ui/PrismRecalibrationTab';
import { AboutTab } from './AboutTab';
import { TeamTab } from '@/platform/auth/ui/TeamTab';
import { authClient } from '@/platform/auth/auth-client';
import { getUserRole } from '@/platform/auth/permissions';
import { isAuthEnabled } from '@/platform/runtime/auth-flag';

export function SettingsTabs() {
  return isAuthEnabled() ? <SignedInSettingsTabs /> : <SettingsTabsView team={false} />;
}

/** A director manages invites on the Team tab (X-05); the API refuses everyone else too. */
function SignedInSettingsTabs() {
  const { data: session } = authClient.useSession();
  return <SettingsTabsView team={session?.user ? getUserRole(session.user) === 'director' : false} />;
}

function SettingsTabsView({ team }: { team: boolean }) {
  const labels = team ? [...tabLabels, ['team', 'Team'] as const] : tabLabels;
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

        {/* Kept mounted while hidden, so an unsaved edit survives a tab switch (C-18). */}
        <TabsContent value="portfolio" forceMount hidden={tab !== 'portfolio'} className="mt-6">
          <PortfolioSettingsTab />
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

        {team && (
          <TabsContent value="team" className="mt-6">
            <TeamTab />
          </TabsContent>
        )}
      </Tabs>
    </div>
  );
}
