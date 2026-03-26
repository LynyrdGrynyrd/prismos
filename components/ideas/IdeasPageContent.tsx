'use client';

import { useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { toast } from 'sonner';
import {
  Lightbulb,
  Clock,
  Search,
  ThumbsUp,
  ThumbsDown,
  RotateCcw,
  ArrowRight,
  Tag,
} from 'lucide-react';
import { useStore } from '@/store';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardFooter, CardHeader } from '@/components/ui/card';
import { SubmitIdeaModal } from './SubmitIdeaModal';
import { IdeaReviewDialog } from './IdeaReviewDialog';
import type { IdeaModel, IdeaStatus } from '@/types/idea-model';
import type { PrismProject } from '@/types/prism-project';
import { DEMO_PORTFOLIO_ID } from '@/data/demo-portfolio';

// ---------------------------------------------------------------------------
// Filter tabs
// ---------------------------------------------------------------------------

type FilterTab = 'all' | IdeaStatus;

const TABS: { key: FilterTab; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'submitted', label: 'Submitted' },
  { key: 'under-review', label: 'Under Review' },
  { key: 'promoted', label: 'Promoted' },
  { key: 'declined', label: 'Declined' },
];

// ---------------------------------------------------------------------------
// Status badge
// ---------------------------------------------------------------------------

function StatusBadge({ status }: { status: IdeaStatus }) {
  switch (status) {
    case 'submitted':
      return (
        <Badge variant="secondary" className="flex items-center gap-1">
          <Clock className="h-3 w-3" aria-hidden="true" />
          Submitted
        </Badge>
      );
    case 'under-review':
      return (
        <Badge className="flex items-center gap-1 bg-amber-100 text-amber-800 hover:bg-amber-100">
          <Search className="h-3 w-3" aria-hidden="true" />
          Under Review
        </Badge>
      );
    case 'promoted':
      return (
        <Badge className="flex items-center gap-1 bg-green-100 text-green-800 hover:bg-green-100">
          <ThumbsUp className="h-3 w-3" aria-hidden="true" />
          Promoted
        </Badge>
      );
    case 'declined':
      return (
        <Badge className="flex items-center gap-1 bg-red-100 text-red-800 hover:bg-red-100">
          <ThumbsDown className="h-3 w-3" aria-hidden="true" />
          Declined
        </Badge>
      );
  }
}

// ---------------------------------------------------------------------------
// Idea card
// ---------------------------------------------------------------------------

interface IdeaCardProps {
  idea: IdeaModel;
  onStartReview: (idea: IdeaModel) => void;
  onOpenReview: (idea: IdeaModel) => void;
  onPromote: (id: string) => void;
  onDecline: (id: string) => void;
  onReopen: (id: string) => void;
}

function IdeaCard({ idea, onStartReview, onOpenReview, onPromote, onDecline, onReopen }: IdeaCardProps) {
  const submittedDate = new Date(idea.submittedAt).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });

  const isUnderReview = idea.status === 'under-review';

  return (
    <Card
      className={['flex flex-col', isUnderReview ? 'cursor-pointer hover:shadow-md transition-shadow' : ''].join(' ')}
      onClick={isUnderReview ? () => onOpenReview(idea) : undefined}
      role={isUnderReview ? 'button' : undefined}
      tabIndex={isUnderReview ? 0 : undefined}
      onKeyDown={isUnderReview ? (e) => { if (e.key === 'Enter' || e.key === ' ') onOpenReview(idea); } : undefined}
      aria-label={isUnderReview ? `Open review for ${idea.title}` : undefined}
    >
      <CardHeader className="pb-2">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-semibold text-[#1e3a5f] leading-snug">{idea.title}</h3>
          <StatusBadge status={idea.status} />
        </div>
      </CardHeader>

      <CardContent className="flex-1 space-y-3 pb-3">
        <p className="text-sm text-muted-foreground line-clamp-2">{idea.description}</p>

        {idea.score !== undefined && (
          <p className="text-sm font-medium text-[#1e3a5f]">
            Score: {idea.score.toFixed(1)}/10
          </p>
        )}

        <div className="flex items-center gap-1 text-xs text-muted-foreground">
          <Lightbulb className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>
            {idea.submittedBy} &middot; {submittedDate}
          </span>
        </div>

        {idea.tags && idea.tags.length > 0 && (
          <div className="flex flex-wrap items-center gap-1" aria-label="Tags">
            <Tag className="h-3 w-3 text-muted-foreground shrink-0" aria-hidden="true" />
            {idea.tags.map((tag) => (
              <span
                key={tag}
                className="inline-flex items-center rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-700"
              >
                {tag}
              </span>
            ))}
          </div>
        )}
      </CardContent>

      <CardFooter className="pt-0 flex gap-2 flex-wrap">
        {idea.status === 'submitted' && (
          <Button
            size="sm"
            variant="outline"
            className="border-[#1e3a5f] text-[#1e3a5f] hover:bg-[#1e3a5f]/10"
            onClick={(e) => { e.stopPropagation(); onStartReview(idea); }}
          >
            Start Review
          </Button>
        )}

        {idea.status === 'under-review' && (
          <Button
            size="sm"
            variant="outline"
            className="border-[#1e3a5f] text-[#1e3a5f] hover:bg-[#1e3a5f]/10"
            onClick={(e) => { e.stopPropagation(); onOpenReview(idea); }}
          >
            Continue Review
          </Button>
        )}

        {idea.status === 'promoted' && idea.promotedToProjectId && (
          <Button size="sm" variant="outline" asChild>
            <Link href="/pipeline">
              View Project
              <ArrowRight className="ml-1 h-3 w-3" aria-hidden="true" />
            </Link>
          </Button>
        )}

        {idea.status === 'declined' && (
          <Button
            size="sm"
            variant="outline"
            onClick={() => onReopen(idea.id)}
          >
            <RotateCcw className="mr-1 h-3 w-3" aria-hidden="true" />
            Reopen
          </Button>
        )}
      </CardFooter>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Page content
// ---------------------------------------------------------------------------

export function IdeasPageContent() {
  const router = useRouter();
  const prismIdeas = useStore((s) => s.prismIdeas);
  const prismPortfolio = useStore((s) => s.prismPortfolio);
  const updatePrismIdea = useStore((s) => s.updatePrismIdea);
  const addPrismProject = useStore((s) => s.addPrismProject);

  const [activeTab, setActiveTab] = useState<FilterTab>('all');
  const [submitModalOpen, setSubmitModalOpen] = useState(false);
  const [reviewIdea, setReviewIdea] = useState<IdeaModel | null>(null);

  // Tab counts
  const counts = useMemo(() => {
    const result: Record<FilterTab, number> = {
      all: prismIdeas.length,
      submitted: 0,
      'under-review': 0,
      promoted: 0,
      declined: 0,
    };
    for (const idea of prismIdeas) {
      result[idea.status] = (result[idea.status] ?? 0) + 1;
    }
    return result;
  }, [prismIdeas]);

  const filteredIdeas = useMemo(
    () =>
      activeTab === 'all'
        ? prismIdeas
        : prismIdeas.filter((i) => i.status === activeTab),
    [prismIdeas, activeTab],
  );

  function handleStartReview(idea: IdeaModel) {
    setReviewIdea(idea);
  }

  function handlePromote(id: string) {
    const idea = prismIdeas.find((i) => i.id === id);
    if (!idea) return;

    const now = new Date().toISOString();
    const projectId = crypto.randomUUID();
    const portfolioId = prismPortfolio?.id ?? DEMO_PORTFOLIO_ID;

    const newProject: PrismProject = {
      id: projectId,
      portfolioId,
      name: idea.title,
      description: idea.description,
      stage: 'discovery',
      gateNumber: 1,
      innovationType: 'incremental',
      status: 'active',
      trl: 2,
      processVariant: 'full',
      trackType: 'commercial',
      sponsor: idea.submittedBy,
      lead: idea.submittedBy,
      teamMembers: [],
      stakeholders: [],
      prismEvaluations: [],
      gateDecisions: [],
      tags: idea.tags ?? [],
      financials: {
        devCost: 0,
        commercializationCost: 0,
        validationCost: 0,
        feasibilityCost: 0,
        discountRate: 0.05,
        cashFlows: [],
        probabilityFeasibilitySuccess: 0.7,
        probabilityDevelopmentSuccess: 0.7,
        probabilityValidationSuccess: 0.8,
        probabilityCommercialSuccess: 0.6,
        resourcesRemaining: 0,
        resourcesRemainingUnit: 'dollars',
        pv: 0,
        ecv: 0,
      },
      createdAt: now,
      updatedAt: now,
    };

    addPrismProject(newProject);
    updatePrismIdea(id, {
      status: 'promoted',
      promotedToProjectId: projectId,
      reviewedAt: now,
      reviewedBy: 'Current User',
    });

    toast.success('Idea promoted to project pipeline');
    router.push('/pipeline');
  }

  function handleDecline(id: string) {
    const now = new Date().toISOString();
    updatePrismIdea(id, {
      status: 'declined',
      reviewedAt: now,
      reviewedBy: 'Current User',
    });
    toast.success('Idea declined');
  }

  function handleReopen(id: string) {
    updatePrismIdea(id, { status: 'submitted' });
    toast.success('Idea reopened');
  }

  return (
    <div className="space-y-6">
      {/* Page header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold font-['Playfair_Display'] text-[#1e3a5f]">
            Ideas Pipeline
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Submit, review, and promote ideas to the project pipeline.
          </p>
        </div>
        <Button
          className="self-start sm:self-auto bg-[#f59e0b] hover:bg-[#f59e0b]/90 text-white font-medium"
          onClick={() => setSubmitModalOpen(true)}
        >
          <Lightbulb className="mr-2 h-4 w-4" aria-hidden="true" />
          Submit Idea
        </Button>
      </div>

      {/* Filter tabs */}
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Filter ideas by status">
        {TABS.map(({ key, label }) => (
          <button
            key={key}
            role="tab"
            aria-selected={activeTab === key}
            onClick={() => setActiveTab(key)}
            className={[
              'inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-medium transition-colors',
              activeTab === key
                ? 'bg-[#1e3a5f] text-white'
                : 'bg-muted text-muted-foreground hover:bg-muted/80',
            ].join(' ')}
          >
            {label}
            <span
              className={[
                'inline-flex h-5 min-w-[1.25rem] items-center justify-center rounded-full px-1 text-xs font-semibold',
                activeTab === key
                  ? 'bg-white/20 text-white'
                  : 'bg-background text-foreground',
              ].join(' ')}
            >
              {counts[key]}
            </span>
          </button>
        ))}
      </div>

      {/* Ideas grid */}
      {filteredIdeas.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed py-16 text-center">
          <Lightbulb className="h-10 w-10 text-muted-foreground/40 mb-3" aria-hidden="true" />
          <p className="text-sm text-muted-foreground">
            {activeTab === 'all'
              ? 'No ideas yet. Submit the first one!'
              : `No ideas with status "${activeTab}".`}
          </p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {filteredIdeas.map((idea) => (
            <IdeaCard
              key={idea.id}
              idea={idea}
              onStartReview={handleStartReview}
              onOpenReview={setReviewIdea}
              onPromote={handlePromote}
              onDecline={handleDecline}
              onReopen={handleReopen}
            />
          ))}
        </div>
      )}

      <SubmitIdeaModal open={submitModalOpen} onOpenChange={setSubmitModalOpen} />

      {reviewIdea && (
        <IdeaReviewDialog
          idea={reviewIdea}
          open={!!reviewIdea}
          onOpenChange={(open) => { if (!open) setReviewIdea(null); }}
        />
      )}
    </div>
  );
}
