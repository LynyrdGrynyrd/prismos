/**
 * Opens a project's edit form with the caret in `field`: what follows `edit-` in the field's id
 * (`project-page/ProjectEditForm.tsx`), such as `technology-newness`.
 */
export function editHref(projectId: string, field: string): string {
  return `/pipeline/${projectId}?edit=${field}`;
}
