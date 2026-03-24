"use client";

import { useMemo, useState } from "react";
import { Pencil, Trash2 } from "lucide-react";
import { useShallow } from "zustand/shallow";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatCurrencyShort } from "@/lib/format-utils";
import { useStore } from "@/store";
import { PartnerForm } from "./partner-form";
import { PartnerImpact } from "./partner-impact";
import { PartnerProjects } from "./partner-projects";
import { PartnerValueSummary } from "./partner-value-summary";
import { PartnerWorkforce } from "./partner-workforce";

export function PartnerDetailDrawer({ partnerId, onClose }: { partnerId: string | null; onClose: () => void; }) {
  const { partners, updatePartner, deletePartner, projects, impactEntries } = useStore(useShallow((state) => ({
    partners: state.partners,
    updatePartner: state.updatePartner,
    deletePartner: state.deletePartner,
    projects: state.projects,
    impactEntries: state.impactEntries,
  })));
  const partner = partners.find((candidate) => candidate.id === partnerId) ?? null;
  const [editFormOpen, setEditFormOpen] = useState(false);

  const partnerData = useMemo(() => {
    if (!partner) return null;
    const normalizedName = partner.name.toLowerCase();
    const associatedProjects = projects.filter((project) => project.partnerName.toLowerCase().includes(normalizedName) || partner.projects.includes(project.id));
    const projectIds = new Set(associatedProjects.map((project) => project.id));
    const associatedImpact = impactEntries.filter((entry) => projectIds.has(entry.projectId));
    const fundingLeveraged = associatedProjects.reduce((sum, project) => sum + (project.fundingAmount ?? 0), 0);
    return { associatedProjects, associatedImpact, fundingLeveraged };
  }, [impactEntries, partner, projects]);

  async function handleDelete(): Promise<void> {
    if (!partnerId) return;
    await deletePartner(partnerId);
    onClose();
  }

  return (
    <>
      <Sheet open={Boolean(partnerId)} onOpenChange={(open) => { if (!open) onClose(); }}>
        <SheetContent side="right" className="w-full overflow-y-auto sm:w-[60vw] sm:max-w-[980px]">
          {partner && partnerData ? (
            <>
              <SheetHeader className="pr-8">
                <div className="flex flex-wrap items-center gap-3">
                  <SheetTitle className="text-xl">{partner.name}</SheetTitle>
                  <Badge variant="outline">{partner.type}</Badge>
                </div>
                <SheetDescription>{partner.relationship?.stage ?? "No relationship stage recorded"}</SheetDescription>
              </SheetHeader>
              <div className="mt-4 flex gap-2">
                <Button size="sm" variant="outline" onClick={() => setEditFormOpen(true)}><Pencil className="mr-2 h-4 w-4" />Edit Partner</Button>
                <AlertDialog>
                  <AlertDialogTrigger asChild><Button size="sm" variant="destructive"><Trash2 className="mr-2 h-4 w-4" />Delete</Button></AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader><AlertDialogTitle>Delete Partner</AlertDialogTitle><AlertDialogDescription>Delete {partner.name}? This cannot be undone.</AlertDialogDescription></AlertDialogHeader>
                    <AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction onClick={handleDelete}>Delete</AlertDialogAction></AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </div>
              <div className="mt-6 space-y-6">
                <PartnerValueSummary projectCount={partnerData.associatedProjects.length} fundingLeveraged={partnerData.fundingLeveraged} placementCount={0} impactCount={partnerData.associatedImpact.length} />
                <Tabs defaultValue="summary" className="space-y-4">
                  <TabsList className="grid h-auto w-full grid-cols-2 gap-1 md:grid-cols-4">
                    <TabsTrigger value="summary">Summary</TabsTrigger>
                    <TabsTrigger value="projects">Projects</TabsTrigger>
                    <TabsTrigger value="impact">Impact</TabsTrigger>
                    <TabsTrigger value="workforce">Workforce</TabsTrigger>
                  </TabsList>
                  <TabsContent value="summary" className="space-y-4">
                    <Card className="border-border/60 shadow-sm">
                      <CardHeader><CardTitle>Partner Summary</CardTitle></CardHeader>
                      <CardContent className="grid gap-4 md:grid-cols-2">
                        <Detail label="Website" value={partner.website ?? "Not recorded"} />
                        <Detail label="Sector" value={partner.sector ?? "Not recorded"} />
                        <Detail label="Relationship" value={partner.relationship?.stage ?? "Not recorded"} />
                        <Detail label="Funding Leveraged" value={formatCurrencyShort(partnerData.fundingLeveraged)} />
                      </CardContent>
                    </Card>
                  </TabsContent>
                  <TabsContent value="projects"><PartnerProjects projects={partnerData.associatedProjects} /></TabsContent>
                  <TabsContent value="impact"><PartnerImpact entries={partnerData.associatedImpact} /></TabsContent>
                  <TabsContent value="workforce"><PartnerWorkforce /></TabsContent>
                </Tabs>
              </div>
            </>
          ) : null}
        </SheetContent>
      </Sheet>
      {partner && (<PartnerForm open={editFormOpen} onOpenChange={setEditFormOpen} initialData={partner} onSubmit={(values) => updatePartner(partner.id, values)} />)}
    </>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">{label}</p>
      <p className="mt-1 text-sm font-medium">{value}</p>
    </div>
  );
}
