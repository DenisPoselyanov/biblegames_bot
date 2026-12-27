import { useQuery } from '@tanstack/react-query';
import { queryClient } from '../lib/queryClient';
import { learningRepo } from '../repos/learningRepo';
import { previewToday, rememberToday } from './todayCache';
import { queryKeys } from './keys';

function todayOptions(userId: string) {
  return {
    queryKey: queryKeys.learning.today(userId),
    queryFn: async () => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 12_000);
      try {
        const view = await learningRepo.getToday(controller.signal);
        rememberToday(userId, view);
        return view;
      } finally {
        clearTimeout(timer);
      }
    },
    staleTime: 30_000,
    // The HTTP client already retries transient GET failures.
    retry: false,
    retryOnMount: false,
  };
}

export function prefetchToday(userId: string) {
  const request = queryClient.prefetchQuery(todayOptions(userId));
  // A paused offline query may never settle. Let the offline screen mount.
  if (previewToday(userId) || !navigator.onLine) return;
  return request;
}

export function useTodayView(userId: string) {
  return useQuery({ ...todayOptions(userId), enabled: Boolean(userId), placeholderData: () => previewToday(userId) });
}
