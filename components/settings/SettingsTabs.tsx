'use client';

import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { tabLabels } from './settings-constants';
import { PortfolioSettingsTab } from './PortfolioSettingsTab';
import { DataManagementTab } from './DataManagementTab';
import { DisplayTab } from './DisplayTab';
import { PrismRecalibrationTab } from './PrismRecalibrationTab';
import { AboutTab } from './AboutTab';

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------

export function SettingsTabs() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Settings</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Configure portfolio parameters, manage data, and customize the display.
        </p>
      </div>

      <Tabs defaultValue="portfolio" className="space-y-6">
        <TabsList className="flex h-auto w-full flex-wrap justify-start gap-2 bg-transparent p-0">
          {tabLabels.map(([value, label]) => (
            <TabsTrigger key={value} value={value} className="border bg-background">
              {label}
            </TabsTrigger>
          ))}
        </TabsList>

        <TabsContent value="portfolio">
          <PortfolioSettingsTab />
        </TabsContent>

        <TabsContent value="data">
          <DataManagementTab />
        </TabsContent>

        <TabsContent value="display">
          <DisplayTab />
        </TabsContent>

        <TabsContent value="recalibration">
          <PrismRecalibrationTab />
        </TabsContent>

        <TabsContent value="about">
          <AboutTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}
