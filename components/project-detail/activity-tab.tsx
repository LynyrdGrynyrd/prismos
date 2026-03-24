'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import type { Comment, Project } from '@/types/project';
import { formatDate } from '@/lib/format-utils';

export function ActivityTab({ project }: { project: Project }) {
  const auditLog = project.auditLog
    .slice()
    .sort((left, right) => Date.parse(right.timestamp) - Date.parse(left.timestamp));

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Audit Log</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {auditLog.length > 0 ? auditLog.map((entry, index) => (
            <div key={`${entry.timestamp}-${index}`}>
              <p className="text-sm font-medium">{entry.change}</p>
              <p className="mt-1 text-xs text-muted-foreground">{formatDate(entry.timestamp)} · {entry.user}</p>
              {index < auditLog.length - 1 ? <Separator className="mt-3" /> : null}
            </div>
          )) : <p className="text-sm text-muted-foreground">No activity logged yet.</p>}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Comments</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {project.comments.length > 0 ? project.comments.map((comment) => (
            <CommentNode key={comment.id} comment={comment} depth={0} />
          )) : <p className="text-sm text-muted-foreground">No comments yet.</p>}
        </CardContent>
      </Card>
    </div>
  );
}

function CommentNode({ comment, depth }: { comment: Comment; depth: number }) {
  return (
    <div className="space-y-3">
      <div className="rounded-lg border p-3" style={{ marginLeft: depth * 16 }}>
        <div className="flex items-center justify-between gap-2">
          <p className="font-medium">{comment.user}</p>
          <p className="text-xs text-muted-foreground">{formatDate(comment.timestamp)}</p>
        </div>
        <p className="mt-2 text-sm text-muted-foreground">{comment.text}</p>
      </div>
      {comment.replies?.map((reply) => (
        <CommentNode key={reply.id} comment={reply} depth={depth + 1} />
      ))}
    </div>
  );
}
