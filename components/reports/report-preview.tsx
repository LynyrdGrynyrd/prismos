'use client';

import { Printer } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { resolveSection, type ReportDataContext } from '@/lib/report-data-assembler';
import type { ReportTemplateConfig } from '@/lib/report-templates';
import { ReportSectionRenderer } from './report-section-renderer';

export function ReportPreview({
  template,
  sections,
  context,
}: {
  template: ReportTemplateConfig;
  sections: ReportTemplateConfig['sections'];
  context: ReportDataContext;
}) {
  return (
    <Card className="border-border/60 shadow-sm print:border-none print:shadow-none">
      <CardHeader className="flex flex-row items-center justify-between gap-4 print:hidden">
        <CardTitle>Printable Preview</CardTitle>
        <Button onClick={() => window.print()}>
          <Printer className="h-4 w-4" />
          Print / Export
        </Button>
      </CardHeader>
      <CardContent className="space-y-6 p-6 print:p-0">
        <div>
          <h1 className="text-2xl font-bold">{template.title}</h1>
          <p className="mt-2 text-sm text-muted-foreground">{template.description}</p>
        </div>
        {sections.slice().sort((left, right) => left.order - right.order).map((section) => {
          const resolved = resolveSection(section, context);
          return (
            <section key={section.id} className="space-y-3 border-t pt-4 first:border-t-0 first:pt-0">
              <h2 className="text-lg font-semibold">{section.title}</h2>
              <ReportSectionRenderer section={section} rendered={resolved.rendered} />
            </section>
          );
        })}
      </CardContent>
    </Card>
  );
}
