import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { PageHeader } from '@/shared/components/PageHeader';

/** What every project page shows for an id with no project: one heading and the way back (U-13). */
export function ProjectNotFound() {
  return (
    <div className="flex flex-col items-center gap-3 py-16 text-center">
      <PageHeader title="Project not found" />
      <Button asChild variant="outline">
        <Link href="/pipeline">
          <ArrowLeft className="mr-2 h-4 w-4" aria-hidden="true" />
          Back to Pipeline
        </Link>
      </Button>
    </div>
  );
}
