import { z } from 'zod';

export const ReportAudienceEnum = z.enum([
  'eda-federal',
  'board',
  'partner',
  'annual-impact',
]);

export const ReportSectionTypeEnum = z.enum(['auto-data', 'narrative', 'chart', 'table']);

export const ReportSectionSchema = z.object({
  id: z.string(),
  title: z.string(),
  type: ReportSectionTypeEnum,
  dataSource: z.string().optional(),
  content: z.string().optional(),
  order: z.number(),
});

export const GeneratedReportSchema = z.object({
  id: z.string(),
  templateAudience: ReportAudienceEnum,
  title: z.string(),
  generatedAt: z.string(),
  generatedBy: z.string(),
  sections: z.array(ReportSectionSchema),
  snapshotData: z.record(z.string(), z.unknown()).optional(),
  createdAt: z.string(),
});

export type ReportAudience = z.infer<typeof ReportAudienceEnum>;
export type ReportSectionType = z.infer<typeof ReportSectionTypeEnum>;
export type ReportSection = z.infer<typeof ReportSectionSchema>;
export type GeneratedReport = z.infer<typeof GeneratedReportSchema>;
