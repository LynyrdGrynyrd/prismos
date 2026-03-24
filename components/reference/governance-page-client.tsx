'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useStore } from '@/store';

export function GovernancePageClient() {
  const governance = useStore((state) => state.portfolioConfig?.governanceStructure ?? null);

  if (!governance) {
    return <div>No governance data available.</div>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Governance</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Leadership structure, advisory council details, and portfolio operating staff.
        </p>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
        <Card className="border-border/60 shadow-sm">
          <CardHeader>
            <CardTitle>Leadership Committee</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {governance.leadershipCommittee.coChairs.map((leader) => (
              <PersonCard key={`${leader.name}-${leader.org}`} name={leader.name} title={leader.title} org={leader.org} />
            ))}
            {governance.leadershipCommittee.viceChair ? (
              <PersonCard
                name={governance.leadershipCommittee.viceChair.name}
                title={governance.leadershipCommittee.viceChair.title}
                org={governance.leadershipCommittee.viceChair.org}
              />
            ) : null}
          </CardContent>
        </Card>

        <Card className="border-border/60 shadow-sm">
          <CardHeader>
            <CardTitle>Advisory Council</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <Info label="Established" value={governance.advisoryCouncil.established} />
            <Info label="Member Count" value={governance.advisoryCouncil.memberCount.toLocaleString()} />
          </CardContent>
        </Card>
      </div>

      <Card className="border-border/60 shadow-sm">
        <CardHeader>
          <CardTitle>Operational Staff</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {governance.operationalStaff.map((member) => (
            <div key={`${member.name}-${member.title}`} className="rounded-lg border bg-muted/30 p-4">
              <p className="font-semibold">{member.name}</p>
              <p className="mt-1 text-sm text-muted-foreground">{member.title}</p>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

function PersonCard({ name, title, org }: { name: string; title: string; org: string }) {
  return (
    <div className="rounded-lg border bg-muted/30 p-4">
      <p className="font-semibold">{name}</p>
      <p className="mt-1 text-sm text-muted-foreground">{title}</p>
      <p className="mt-1 text-sm text-muted-foreground">{org}</p>
    </div>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">{label}</p>
      <p className="mt-1 text-sm font-medium">{value}</p>
    </div>
  );
}
