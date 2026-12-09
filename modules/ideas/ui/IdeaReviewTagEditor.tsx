'use client';

import { X } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

interface IdeaReviewTagEditorProps {
  addTag: () => void;
  onTagInputChange: (value: string) => void;
  onTagRemove: (tag: string) => void;
  tagInput: string;
  tags: string[];
}

export function IdeaReviewTagEditor({
  addTag,
  onTagInputChange,
  onTagRemove,
  tagInput,
  tags,
}: IdeaReviewTagEditorProps) {
  return (
    <div className="space-y-1.5">
      <label className="block text-sm font-medium">Tags</label>
      {tags.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {tags.map((tag) => (
            <Badge
              key={tag}
              variant="secondary"
              className="flex items-center gap-1 pr-1"
            >
              {tag}
              <button
                type="button"
                onClick={() => onTagRemove(tag)}
                className="rounded-full hover:bg-muted ml-0.5"
                aria-label={`Remove tag ${tag}`}
              >
                <X className="h-3 w-3" aria-hidden="true" />
              </button>
            </Badge>
          ))}
        </div>
      )}
      <div className="flex gap-2">
        <Input
          value={tagInput}
          onChange={(event) => onTagInputChange(event.target.value)}
          placeholder="Add a tag..."
          className="flex-1"
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              addTag();
            }
          }}
        />
        <Button type="button" variant="outline" size="sm" onClick={addTag}>
          Add
        </Button>
      </div>
    </div>
  );
}
