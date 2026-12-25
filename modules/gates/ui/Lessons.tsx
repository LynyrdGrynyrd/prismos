import { hasLessons, type PostLaunchReview } from '@/modules/gates/model/post-launch-review';

/** What a post-launch review teaches the next project. */
export function Lessons({ review }: { review: PostLaunchReview }) {
  if (!hasLessons(review)) return null;
  const { lessonsLearned, retrospectiveNotes, lessonTags } = review;
  return (
    <dl className="flex flex-col gap-2 text-sm">
      {lessonsLearned && (
        <div>
          <dt className="font-medium">Lessons learned</dt>
          <dd className="whitespace-pre-wrap">{lessonsLearned}</dd>
        </div>
      )}
      {retrospectiveNotes && (
        <div>
          <dt className="font-medium">What to do differently</dt>
          <dd className="whitespace-pre-wrap">{retrospectiveNotes}</dd>
        </div>
      )}
      {lessonTags && lessonTags.length > 0 && (
        <div>
          <dt className="font-medium">Tags</dt>
          <dd>{lessonTags.join(' · ')}</dd>
        </div>
      )}
    </dl>
  );
}
