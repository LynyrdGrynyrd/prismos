'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { resolveSection, type ReportDataContext } from '@/lib/report-data-assembler';
import type { ReportTemplateConfig } from '@/lib/report-templates';
import { ReportSectionRenderer } from './report-section-renderer';

export function ReportBuilder({
  template,
  context,
  sections,
  onSectionContentChange,
}: {
  template: ReportTemplateConfig;
  context: ReportDataContext;
  sections: ReportTemplateConfig['sections'];
  onSectionContentChange: (sectionId: string, content: string) => void;
}) {
  return (
    <div className="space-y-4">
      <Card className="border-border/60 shadow-sm">
        <CardHeader>
          <CardTitle>{template.title}</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">{template.description}</p>
        </CardContent>
      </Card>

      {sections.slice().sort((left, right) => left.order - right.order).map((section) => {
        const resolved = resolveSection(section, context);
        return (
          <Card key={section.id} className="border-border/60 shadow-sm">
            <CardHeader>
              <CardTitle className="text-base">{section.title}</CardTitle>
            </CardHeader>
            <CardContent>
              <ReportSectionRenderer
                section={section}
                rendered={resolved.rendered}
                editable
                onNarrativeChange={(content) => onSectionContentChange(section.id, content)}
              />
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
