'use client';

import { Card, CardContent } from '@/components/ui/card';
import type { ReportTemplateConfig } from '@/lib/report-templates';

export function TemplateSelector({
  templates,
  selectedAudience,
  onSelect,
}: {
  templates: ReportTemplateConfig[];
  selectedAudience?: string;
  onSelect: (template: ReportTemplateConfig) => void;
}) {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {templates.map((template) => (
        <button key={template.audience} type="button" onClick={() => onSelect(template)} className="text-left">
          <Card className={`border-border/60 shadow-sm transition-shadow hover:shadow-md ${selectedAudience === template.audience ? 'ring-2 ring-primary' : ''}`}>
            <CardContent className="space-y-3 p-5">
              <div>
                <p className="text-lg font-semibold">{template.title}</p>
                <p className="mt-1 text-sm text-muted-foreground">{template.description}</p>
              </div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">{template.sections.length} sections</p>
            </CardContent>
          </Card>
        </button>
      ))}
    </div>
  );
}
