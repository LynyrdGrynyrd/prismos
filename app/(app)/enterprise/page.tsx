import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

export const metadata: Metadata = { title: 'Settings | Pippin' };

export default function EnterprisePage() {
  redirect('/settings');
}
