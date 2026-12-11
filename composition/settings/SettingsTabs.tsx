'use client';

import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/shared/ui/tabs';
import { tabLabels } from './settings-constants';
import { PortfolioSettingsTab } from '@/modules/portfolio/ui/PortfolioSettingsTab';
import { DataManagementTab } from '@/composition/data/ui/DataManagementTab';
import { DisplayTab } from './DisplayTab';
import { PrismRecalibrationTab } from '@/modules/prism/ui/PrismRecalibrationTab';
import { AboutTab } from './AboutTab';

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------

export function SettingsTabs() {
  return (
    <div className="space-y-6">
      <Tabs defaultValue="portfolio">
        <TabsList aria-label="Settings sections" className="flex h-auto w-full flex-wrap justify-start gap-2 bg-transparent p-0">
          {tabLabels.map(([value, label]) => (
            <TabsTrigger
              key={value}
              value={value}
              className="border bg-background font-semibold data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"
            >
              {label}
            </TabsTrigger>
          ))}
        </TabsList>

        <TabsContent value="portfolio" className="mt-6">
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
      </Tabs>
    </div>
  );
}
