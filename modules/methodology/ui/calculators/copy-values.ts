import { toast } from 'sonner';
import { copyToClipboard } from '@/shared/lib/clipboard';

/** Copies a calculator's values and says whether that worked, as the PRISM calculator does (C-15). */
export async function copyValues(text: string): Promise<void> {
  if (await copyToClipboard(text)) toast.success('Values copied.');
  else toast.error('Could not copy the values.');
}
