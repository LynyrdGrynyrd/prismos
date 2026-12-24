'use client';

import { useEffect, type ReactNode } from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { isProductProject, type PrismProject } from '@/modules/projects/model';
import { PageHeader } from '@/shared/components/PageHeader';
import { cn } from '@/shared/lib/utils';

const PAGES = [
  { key: 'overview', label: 'Overview', path: '' },
  { key: 'prism', label: 'PRISM', path: '/prism' },
  { key: 'financials', label: 'Financials', path: '/financials' },
  { key: 'one-pager', label: 'One-pager', path: '/one-pager' },
] as const;

export type ProjectPage = (typeof PAGES)[number]['key'];

/**
 * Names the browser tab. The route's metadata cannot: projects load in the browser, so every project
 * page would be "Project Detail | PrismOS" alike. On a full load React hydrates that metadata
 * after this effect and writes it over the name, so the name goes back while the page is at its address.
 */
export function useDocumentTitle(title: string) {
  useEffect(() => {
    const name = `${title} | PrismOS`;
    const { pathname } = window.location;
    document.title = name;
    // Read back: the browser drops double spaces, and a name that never matched would be set for ever.
    const shown = document.title;
    const observer = new MutationObserver(() => {
      if (document.title !== shown && window.location.pathname === pathname) document.title = name;
    });
    observer.observe(document.head, { childList: true, characterData: true, subtree: true });
    return () => observer.disconnect();
  }, [title]);
}

/**
 * The header over every project page: the way back to the pipeline, the project name and
 * links to the project's four pages, with the page's actions at the right. Paper gets the name alone,
 * and none on the one-pager, whose sheet prints its own.
 */
export function ProjectHeader({
  project,
  current,
  actions,
}: {
  project: Pick<PrismProject, 'id' | 'name' | 'trackType'>;
  current: ProjectPage;
  actions?: ReactNode;
}) {
  const label = PAGES.find((page) => page.key === current)!.label;
  const pageName = current === 'prism' && !isProductProject(project) ? 'SPARK' : label;
  useDocumentTitle(current === 'overview' ? project.name : `${project.name} · ${pageName}`);
  return (
    <div className={cn('flex flex-col gap-2', current === 'one-pager' && 'print:hidden')}>
      <Button asChild variant="ghost" size="sm" className="-ml-2 self-start print:hidden">
        <Link href="/pipeline">
          <ArrowLeft className="mr-1 h-4 w-4" aria-hidden="true" />
          Pipeline
        </Link>
      </Button>
      <PageHeader title={project.name} />
      {/* min-h is a small button (36px), its pb-1.5 and the 1px border: the tabs sit at one height with or without actions */}
      <div className="flex min-h-[43px] flex-wrap items-end justify-between gap-x-4 gap-y-2 border-b print:hidden">
        <nav aria-label="Project">
          <ul className="flex gap-5">
            {PAGES.map((page) => (
              <li key={page.key}>
                <Link
                  href={`/pipeline/${project.id}${page.path}`}
                  aria-current={page.key === current ? 'page' : undefined}
                  className={`-mb-px inline-block border-b-2 pb-2 text-sm ${
                    page.key === current
                      ? 'border-foreground font-semibold text-foreground'
                      : 'border-transparent text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {/* An AI-adoption project is scored with SPARK on the same page. */}
                  {page.key === 'prism' && !isProductProject(project) ? 'SPARK' : page.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        {actions && <div className="flex items-center gap-2 pb-1.5">{actions}</div>}
      </div>
    </div>
  );
}
