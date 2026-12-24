'use client';

import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Pencil, Plus, Trash2 } from 'lucide-react';
import { isUnnamed } from '@/modules/prism/model';
import { isPrismComplete, type PrismCalculations, type PrismRater } from '@/modules/projects/model';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/shared/ui/alert-dialog';
import { Button } from '@/shared/ui/button';
import { RaterNameForm } from './RaterNameForm';

/** One person's card: who they are, the name to show, and their own results. */
export interface RaterCard {
  rater: PrismRater;
  name: string;
  calculations: PrismCalculations;
}

export interface RaterBarProps {
  cards: RaterCard[];
  openCard: RaterCard;
  /** Whether this person may add people: on a shared browser, and in DB mode for a role that edits the project. */
  mayAdd: boolean;
  mayRename: boolean;
  mayRemove: boolean;
  onOpen: (raterId: string) => void;
  onAdd: (name: string) => string | null;
  onRename: (name: string) => string | null;
  onRemove: () => void;
}

/** The people scoring the project, whose card is open, and the ways to add, rename and remove them. */
export function RaterBar({ cards, openCard, mayAdd, mayRename, mayRemove, onOpen, onAdd, onRename, onRemove }: RaterBarProps) {
  const [editing, setEditing] = useState<'add' | 'rename' | null>(null);
  const list = useRef<HTMLDivElement>(null);
  const addButton = useRef<HTMLButtonElement>(null);
  const renameButton = useRef<HTMLButtonElement>(null);
  const { rater, name } = openCard;
  const asksName = mayRename && isUnnamed(rater);

  // Adding, naming or removing someone takes the control that had focus away: it goes to the open card's
  // button once that is on the page.
  const focusOpenCard = useRef(false);
  const focusOpen = () => list.current?.querySelector<HTMLElement>('[aria-pressed="true"]')?.focus();
  useEffect(() => {
    if (!focusOpenCard.current) return;
    focusOpenCard.current = false;
    focusOpen();
  });
  const removed = useRef(false);

  const close = (opener: HTMLButtonElement | null) => {
    opener?.focus();
    setEditing(null);
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <div ref={list} role="group" aria-label="PRISM raters" className="flex flex-wrap items-center gap-2">
          {cards.map((card) => {
            const isOpen = card.rater.id === rater.id;
            return (
              <Button
                key={card.rater.id}
                type="button"
                size="sm"
                variant={isOpen ? 'default' : 'outline'}
                aria-pressed={isOpen}
                onClick={() => {
                  onOpen(card.rater.id);
                  setEditing(null);
                }}
                className="h-auto min-h-9 max-w-full whitespace-normal py-1.5 text-left"
              >
                {isPrismComplete(card.calculations) && <CheckCircle2 aria-hidden="true" />}
                <span>
                  {card.name} · {card.calculations.scoredCriteria} of 7
                </span>
              </Button>
            );
          })}
        </div>
        {(mayAdd || mayRename || mayRemove) && (
          <div className="flex flex-wrap items-center gap-1">
            {mayAdd && (
              <Button ref={addButton} type="button" variant="outline" size="sm" aria-expanded={editing === 'add'} onClick={() => setEditing('add')}>
                <Plus aria-hidden="true" />
                Add Rater
              </Button>
            )}
            {mayRename && !asksName && (
              <Button
                ref={renameButton}
                type="button"
                variant="ghost"
                size="sm"
                aria-label={`Rename ${name}`}
                aria-expanded={editing === 'rename'}
                onClick={() => setEditing('rename')}
              >
                <Pencil aria-hidden="true" />
                Rename
              </Button>
            )}
            {mayRemove && (
              // Keyed by rater, so the question never names the next one as it closes.
              <AlertDialog key={rater.id}>
                <AlertDialogTrigger asChild>
                  <Button type="button" variant="ghost" size="sm" aria-label={`Remove ${name}`}>
                    <Trash2 aria-hidden="true" />
                    Remove
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent
                  onCloseAutoFocus={(event) => {
                    if (!removed.current) return;
                    removed.current = false;
                    event.preventDefault();
                    focusOpen();
                  }}
                >
                  <AlertDialogHeader>
                    <AlertDialogTitle>Remove {name} and their scores?</AlertDialogTitle>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction
                      variant="destructive"
                      onClick={() => {
                        removed.current = true;
                        onRemove();
                      }}
                    >
                      Remove Rater
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            )}
          </div>
        )}
      </div>

      {mayAdd && editing === 'add' && (
        <RaterNameForm
          key="add"
          label="New rater’s name"
          submitLabel="Add"
          autoFocus
          onSubmit={(value) => {
            const refused = onAdd(value);
            if (refused === null) {
              focusOpenCard.current = true;
              setEditing(null);
            }
            return refused;
          }}
          onCancel={() => close(addButton.current)}
        />
      )}
      {mayRename && editing === 'rename' && (
        <RaterNameForm
          key={rater.id}
          label="Name"
          submitLabel="Save"
          initialName={name}
          autoFocus
          onSubmit={(value) => {
            const refused = onRename(value);
            if (refused === null) close(renameButton.current);
            return refused;
          }}
          onCancel={() => close(renameButton.current)}
        />
      )}
      {asksName && editing === null && (
        <RaterNameForm
          key={`name-${rater.id}`}
          label="Whose card is this?"
          submitLabel="Save"
          onSubmit={(value) => {
            const refused = onRename(value);
            if (refused === null) focusOpenCard.current = true;
            return refused;
          }}
        />
      )}
    </div>
  );
}
