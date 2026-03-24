'use client';

import { useMemo, useState } from 'react';
import { FileText, Save } from 'lucide-react';
import { useShallow } from 'zustand/shallow';
import { ReportBuilder } from '@/components/reports/report-builder';
import { ReportPreview } from '@/components/reports/report-preview';
import { TemplateSelector } from '@/components/reports/template-selector';
import { Button } from '@/components/ui/button';
import { REPORT_TEMPLATES, type ReportTemplateConfig } from '@/lib/report-templates';
import { useStore } from '@/store';
import type { ReportSection } from '@/types/report-template';

export function ReportsPageClient() {
  const {
    portfolioConfig, projects, fundingOpportunities, impactEntries,
    governanceEvents, generatedReports, addGeneratedReport,
  } = useStore(useShallow((state) => ({
    portfolioConfig: state.portfolioConfig,
    projects: state.projects,
    fundingOpportunities: state.fundingOpportunities,
    impactEntries: state.impactEntries,
    governanceEvents: state.governanceEvents,
    generatedReports: state.generatedReports,
    addGeneratedReport: state.addGeneratedReport,
  })));
  const [selectedTemplate, setSelectedTemplate] = useState<ReportTemplateConfig | null>(REPORT_TEMPLATES[0]);
  const [sections, setSections] = useState<ReportSection[]>(REPORT_TEMPLATES[0].sections);

  const context = useMemo(() => ({
    portfolioConfig,
    projects,
    fundingOpportunities,
    impactEntries,
    governanceEvents,
  }), [fundingOpportunities, governanceEvents, impactEntries, portfolioConfig, projects]);

  function handleSelectTemplate(template: ReportTemplateConfig) {
    setSelectedTemplate(template);
    setSections(template.sections.map((section) => ({ ...section })));
  }

  function updateSectionContent(sectionId: string, content: string) {
    setSections((current) => current.map((section) => (section.id === sectionId ? { ...section, content } : section)));
  }

  async function handleGenerateReport() {
    if (!selectedTemplate) return;
    await addGeneratedReport({
      templateAudience: selectedTemplate.audience,
      title: selectedTemplate.title,
      generatedAt: new Date().toISOString(),
      generatedBy: 'Portfolio Manager',
      sections,
      snapshotData: { projectCount: projects.length, generatedReports: generatedReports.length },
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Reports</h1>
          <p className="mt-1 text-sm text-muted-foreground">Generate audience-specific reports from live portfolio, funding, and governance data.</p>
        </div>
        <Button onClick={handleGenerateReport} disabled={!selectedTemplate}>
          <Save className="h-4 w-4" />
          Generate Report
        </Button>
      </div>
      <TemplateSelector templates={REPORT_TEMPLATES} selectedAudience={selectedTemplate?.audience} onSelect={handleSelectTemplate} />
      {selectedTemplate ? (
        <div className="grid gap-6 lg:grid-cols-2 xl:grid-cols-[1.1fr_0.9fr]">
          <ReportBuilder template={selectedTemplate} context={context} sections={sections} onSectionContentChange={updateSectionContent} />
          <ReportPreview template={selectedTemplate} sections={sections} context={context} />
        </div>
      ) : (
        <div className="rounded-lg border bg-card p-6 text-sm text-muted-foreground">
          <FileText className="mb-3 h-5 w-5" />
          Select a template to start building a report.
        </div>
      )}
    </div>
  );
}
