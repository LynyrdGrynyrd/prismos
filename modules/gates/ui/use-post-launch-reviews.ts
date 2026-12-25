'use client';

import { useEffect } from 'react';
import { useShallow } from 'zustand/shallow';
import { useStore } from '@/composition/store';
import type { PostLaunchReview } from '@/modules/gates/model';

/** Every post-launch review, loading them if no screen has yet, once the data layer is ready. */
export function usePostLaunchReviews(): { reviews: PostLaunchReview[]; hydrated: boolean } {
  const { ready, reviews, hydrated, load } = useStore(
    useShallow((s) => ({
      ready: s.isHydrated,
      reviews: s.postLaunchReviews,
      hydrated: s.isPostLaunchReviewsHydrated,
      load: s.loadPostLaunchReviews,
    })),
  );
  // A page can render before the store loads, and the data layer is set only then.
  useEffect(() => {
    if (ready && !hydrated) void load();
  }, [ready, hydrated, load]);
  return { reviews, hydrated };
}
