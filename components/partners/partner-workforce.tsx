'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export function PartnerWorkforce() {
  return (
    <Card className="border-border/60 shadow-sm">
      <CardHeader>
        <CardTitle>Workforce</CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-sm text-muted-foreground">Workforce placement tracking not included in this version.</p>
      </CardContent>
    </Card>
  );
}
