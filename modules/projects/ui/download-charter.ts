import type { PrismProject } from '@/modules/projects/model/prism-project';
import { formatCharterHtml } from '@/modules/projects/model/charter-export';

/**
 * Save a project's charter as an HTML file. A DOM side effect, so it lives in the UI layer
 * (models stay pure); never call it during SSR.
 */
export function downloadCharterHtml(project: PrismProject): void {
  if (typeof window === 'undefined') return;
  const html = formatCharterHtml(project);
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${project.name.replace(/[^a-z0-9-_]+/gi, '-').toLowerCase()}-charter.html`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
