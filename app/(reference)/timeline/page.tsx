import type { Metadata } from 'next';
import { TimelinePageClient } from '@/components/reference/timeline-page-client';

export const metadata: Metadata = {
  title: 'Timeline | PIC InnovationOS',
};

export default function TimelinePage() {
  return <TimelinePageClient />;
}
