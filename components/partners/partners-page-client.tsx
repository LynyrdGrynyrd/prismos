'use client';

import { useMemo, useState } from 'react';
import { Plus, Search } from 'lucide-react';
import { PartnerDetailDrawer } from '@/components/partners/partner-detail-drawer';
import { PartnerForm } from '@/components/partners/partner-form';
import { PartnerGrid } from '@/components/partners/partner-grid';
import { PartnerStats } from '@/components/partners/partner-stats';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useStore } from '@/store';

export function PartnersPageClient() {
  const partners = useStore((state) => state.partners);
  const addPartner = useStore((state) => state.addPartner);
  const [query, setQuery] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [selectedPartnerId, setSelectedPartnerId] = useState<string | null>(null);

  const filteredPartners = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) {
      return partners;
    }

    return partners.filter((partner) => partner.name.toLowerCase().includes(normalized));
  }, [partners, query]);

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Partners Ecosystem</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Search and review cornerstone, research, investing, and community partners across the PIC network.
          </p>
        </div>
        <Button onClick={() => setFormOpen(true)}>
          <Plus className="mr-2 h-4 w-4" />
          Add Partner
        </Button>
      </div>

      <PartnerStats partners={filteredPartners} />

      <div className="relative max-w-sm">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search partners..."
          className="pl-9"
        />
      </div>

      <PartnerGrid partners={filteredPartners} onSelect={setSelectedPartnerId} />

      <PartnerForm
        open={formOpen}
        onOpenChange={setFormOpen}
        onSubmit={async (values) => {
          try {
            await addPartner(values);
          } catch (error) {
            console.error('Failed to add partner:', error);
          }
        }}
      />

      <PartnerDetailDrawer
        partnerId={selectedPartnerId}
        onClose={() => setSelectedPartnerId(null)}
      />
    </div>
  );
}
