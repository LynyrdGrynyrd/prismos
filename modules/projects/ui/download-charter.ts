import type { PrismProject } from '@/modules/projects/model/prism-project';
import { formatCharterHtml } from '@/modules/projects/model/charter-export';
import { downloadFile } from '@/shared/lib/download-file';

/**
 * Save a project's charter as an HTML file. A DOM side effect, so it lives in the UI layer
 * (models stay pure); never call it during SSR.
 */
export function downloadCharterHtml(project: PrismProject): void {
  if (typeof window === 'undefined') return;
  const html = formatCharterHtml(project);
  downloadFile(
    `${project.name.replace(/[^a-z0-9-_]+/gi, '-').toLowerCase()}-charter.html`,
    new Blob([html], { type: 'text/html;charset=utf-8' }),
  );
}
