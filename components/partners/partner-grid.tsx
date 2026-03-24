'use client';

import { PartnerCard } from '@/components/partners/partner-card';
import type { Partner } from '@/types/portfolio';

const SECTION_ORDER: Array<{ type: Partner['type']; title: string; featured?: boolean }> = [
  { type: 'cornerstone', title: 'Cornerstone Partners', featured: true },
  { type: 'research', title: 'Research Partners' },
  { type: 'investing', title: 'Investing Partners' },
  { type: 'community', title: 'Community Partners' },
];

export function PartnerGrid({ partners, onSelect }: { partners: Partner[]; onSelect?: (partnerId: string) => void }) {
  return (
    <div className="space-y-8">
      {SECTION_ORDER.map((section) => {
        const items = partners.filter((partner) => partner.type === section.type);

        if (items.length === 0) {
          return null;
        }

        return (
          <section key={section.type} className="space-y-4">
            <div>
              <h2 className="text-xl font-semibold tracking-tight">{section.title}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{items.length} organizations</p>
            </div>
            <div className={section.featured ? 'grid gap-4 lg:grid-cols-2' : 'grid gap-4 md:grid-cols-2 xl:grid-cols-3'}>
              {items.map((partner) => (
                <PartnerCard key={partner.id} partner={partner} onOpen={onSelect} />
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
