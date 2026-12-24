'use client';

import { Component, type ReactNode } from 'react';
import { Card, CardContent } from '@/shared/ui/card';
import { AlertTriangle } from 'lucide-react';
import { Button, buttonVariants } from '@/shared/ui/button';
import { CopyErrorDetails } from './CopyErrorDetails';

interface Props {
  children: ReactNode;
  fallbackLabel?: string;
}

interface State {
  hasError: boolean;
  error?: unknown;
  resetKey: number;
}

export class SectionErrorBoundary extends Component<Props, State> {
  override state: State = { hasError: false, resetKey: 0 };

  static getDerivedStateFromError(error: unknown) {
    return { hasError: true, error };
  }

  override componentDidCatch(error: Error) {
    console.error(`[SectionErrorBoundary${this.props.fallbackLabel ? `: ${this.props.fallbackLabel}` : ''}]`, error);
  }

  override render() {
    if (this.state.hasError) {
      return (
        <Card className="border-destructive/50">
          <CardContent className="flex flex-col items-center gap-3 p-6 text-center">
            <AlertTriangle className="h-8 w-8 text-destructive" />
            <p className="text-sm font-medium">
              Something went wrong{this.props.fallbackLabel ? ` in ${this.props.fallbackLabel}` : ''}
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              <Button variant="outline" size="sm" onClick={() => this.setState((s) => ({ hasError: false, resetKey: s.resetKey + 1 }))}>
                Try Again
              </Button>
              <CopyErrorDetails error={this.state.error} className={buttonVariants({ variant: 'outline', size: 'sm' })} />
            </div>
          </CardContent>
        </Card>
      );
    }
    return <div key={this.state.resetKey}>{this.props.children}</div>;
  }
}
