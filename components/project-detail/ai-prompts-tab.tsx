'use client';

import { useState } from 'react';
import { Bot, Check, ClipboardCopy, FileText, PieChart, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  generatePrismPrompt,
  generatePortfolioAnalysisPrompt,
  generateGateReviewPrompt,
  copyToClipboard,
} from '@/lib/prompt-generator';
import { useStore } from '@/store';
import type { Project } from '@/types/project';

function CopyButton({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    const success = await copyToClipboard(text);
    if (success) {
      setCopied(true);
      toast.success('Prompt copied to clipboard');
      setTimeout(() => setCopied(false), 2000);
    } else {
      toast.error('Failed to copy — try selecting and copying manually');
    }
  }

  return (
    <Button
      onClick={handleCopy}
      variant={copied ? 'default' : 'outline'}
      size="sm"
      aria-label={`Copy ${label} prompt to clipboard`}
      data-testid="copy-prompt-button"
    >
      {copied ? (
        <>
          <Check className="mr-1.5 h-3.5 w-3.5" />
          Copied
        </>
      ) : (
        <>
          <ClipboardCopy className="mr-1.5 h-3.5 w-3.5" />
          Copy to Clipboard
        </>
      )}
    </Button>
  );
}

function PromptPreview({ prompt, label }: { prompt: string; label: string }) {
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <CopyButton text={prompt} label={label} />
        <Badge variant="secondary" className="text-xs">
          {prompt.length.toLocaleString()} characters
        </Badge>
      </div>
      <ScrollArea className="h-[400px] rounded-md border">
        <pre className="whitespace-pre-wrap p-4 font-mono text-xs leading-relaxed">
          {prompt}
        </pre>
      </ScrollArea>
      <p className="text-xs text-muted-foreground">
        Paste this prompt into Claude, ChatGPT, Gemini, or any LLM to get an
        independent analysis.
      </p>
    </div>
  );
}

/**
 * AI Prompts tab for the project detail drawer.
 *
 * Accepts the PIC Project type (used by the drawer). Looks up the corresponding
 * PrismProject from the store to generate prompts. Falls back gracefully when
 * no PrismProject is found.
 */
export function AiPromptsTab({ project }: { project: Project }) {
  const prismProject = useStore((s) =>
    s.prismProjects.find((p) => p.id === project.id),
  );
  const prismProjects = useStore((s) => s.prismProjects);

  if (!prismProject) {
    return (
      <div className="space-y-4 pt-4">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Bot className="h-5 w-5 text-muted-foreground" />
              <CardTitle className="text-base">AI Prompt Generation</CardTitle>
            </div>
            <CardDescription>
              No PRISM project data found for &ldquo;{project.name}&rdquo;. AI
              prompts require PRISM evaluation data. Create a PRISM evaluation
              first, then return here to generate prompts.
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    );
  }

  const latestEval =
    prismProject.prismEvaluations.length > 0
      ? prismProject.prismEvaluations.reduce((latest, current) =>
          new Date(current.updatedAt) > new Date(latest.updatedAt)
            ? current
            : latest,
        )
      : undefined;

  const prompts = {
    prism: {
      prompt: generatePrismPrompt(prismProject, latestEval),
      label: 'PRISM evaluation',
    },
    portfolio: {
      prompt: generatePortfolioAnalysisPrompt(prismProjects),
      label: 'Portfolio analysis',
    },
    gate: {
      prompt: generateGateReviewPrompt(prismProject, prismProject.gateNumber),
      label: 'Gate review',
    },
  };

  return (
    <div className="space-y-4 pt-4">
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center gap-2">
            <Bot className="h-5 w-5 text-navy-800 dark:text-slate-300" />
            <CardTitle className="text-base">AI Prompt Generation</CardTitle>
          </div>
          <CardDescription>
            Generate structured prompts for any LLM. No API key required — copy
            the prompt and paste it into your preferred AI assistant.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="prism">
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="prism" className="gap-1.5">
                <FileText className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">PRISM</span>
              </TabsTrigger>
              <TabsTrigger value="portfolio" className="gap-1.5">
                <PieChart className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Portfolio</span>
              </TabsTrigger>
              <TabsTrigger value="gate" className="gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Gate Review</span>
              </TabsTrigger>
            </TabsList>

            <TabsContent value="prism" className="mt-4">
              <PromptPreview
                prompt={prompts.prism.prompt}
                label={prompts.prism.label}
              />
            </TabsContent>

            <TabsContent value="portfolio" className="mt-4">
              <PromptPreview
                prompt={prompts.portfolio.prompt}
                label={prompts.portfolio.label}
              />
            </TabsContent>

            <TabsContent value="gate" className="mt-4">
              <PromptPreview
                prompt={prompts.gate.prompt}
                label={prompts.gate.label}
              />
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
}
