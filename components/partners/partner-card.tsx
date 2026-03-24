'use client';

import { useState } from 'react';
import Image from 'next/image';
import { ChevronDown, Globe, Mail, Phone } from 'lucide-react';
// Logos use a white-bg container instead of Avatar to handle JPGs with baked-in white backgrounds
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import type { Partner } from '@/types/portfolio';

function initials(name: string) {
  return name
    .split(' ')
    .slice(0, 2)
    .map((part) => part.charAt(0))
    .join('')
    .toUpperCase();
}

function healthTone(partner: Partner) {
  const status = partner.health?.override?.status ?? partner.health?.computed;
  if (status === 'green') return 'bg-emerald-500';
  if (status === 'yellow') return 'bg-amber-500';
  if (status === 'red') return 'bg-red-500';
  return 'bg-slate-400';
}

export function PartnerCard({
  partner,
  onOpen,
}: {
  partner: Partner;
  onOpen?: (partnerId: string) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const projectCount = partner.projects.length;

  const relationshipSummary = partner.relationship
    ? [partner.relationship.stage, partner.relationship.nextAction].filter(Boolean).join(' · ')
    : 'No relationship metadata yet';

  return (
    <Card
      className="border-border/60 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md"
      role={onOpen ? 'button' : undefined}
      tabIndex={onOpen ? 0 : undefined}
      onClick={() => onOpen?.(partner.id)}
      onKeyDown={(event) => {
        if (!onOpen) return;
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onOpen(partner.id);
        }
      }}
    >
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-16 shrink-0 items-center justify-center overflow-hidden rounded-md border bg-background p-1">
              {partner.logoUrl ? (
                <Image src={partner.logoUrl} alt={partner.name} width={56} height={40} className="h-full w-full object-contain" />
              ) : (
                <span className="text-xs font-semibold text-muted-foreground">{initials(partner.name)}</span>
              )}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <p className="truncate font-semibold">{partner.name}</p>
                <span className={cn('h-2.5 w-2.5 rounded-full', healthTone(partner))} role="img" aria-label={`Health: ${partner.health?.override?.status ?? partner.health?.computed ?? 'unknown'}`} />
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <Badge variant="outline">{partner.type}</Badge>
                <Badge variant="secondary">{projectCount} project{projectCount === 1 ? '' : 's'}</Badge>
              </div>
              <p className="mt-2 text-xs text-muted-foreground">{relationshipSummary}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setExpanded((current) => !current)}
            className="rounded-md p-1 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            aria-expanded={expanded ? 'true' : 'false'}
            aria-label={expanded ? 'Collapse partner details' : 'Expand partner details'}
          >
            <ChevronDown className={cn('h-4 w-4 transition-transform', expanded && 'rotate-180')} />
          </button>
        </div>

        {expanded ? (
          <div className="mt-4 space-y-4 border-t pt-4">
            {partner.website ? (
              <a href={partner.website} target="_blank" rel="noreferrer" className="flex items-center gap-2 text-sm text-primary hover:underline">
                <Globe className="h-4 w-4" />
                {partner.website}
              </a>
            ) : null}

            {partner.contacts.length > 0 ? (
              <div className="space-y-3">
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">Contacts</p>
                {partner.contacts.map((contact) => (
                  <div key={contact.id} className="rounded-lg border bg-muted/40 p-3 text-sm">
                    <p className="font-medium">{contact.name}</p>
                    {contact.title ? <p className="text-muted-foreground">{contact.title}</p> : null}
                    <div className="mt-2 space-y-1 text-muted-foreground">
                      {contact.email ? <p className="flex items-center gap-2"><Mail className="h-3.5 w-3.5" />{contact.email}</p> : null}
                      {contact.phone ? <p className="flex items-center gap-2"><Phone className="h-3.5 w-3.5" />{contact.phone}</p> : null}
                      {contact.notes ? <p>{contact.notes}</p> : null}
                    </div>
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
