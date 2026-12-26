import { useQuery } from '@tanstack/react-query';
import { queryClient } from '../lib/queryClient';
import { learningRepo } from '../repos/learningRepo';
import { queryKeys } from './keys';

function todayOptions(userId: string) {
  return {
    queryKey: queryKeys.learning.today(userId),
    queryFn: () => learningRepo.getToday(),
    staleTime: 30_000,
    // The HTTP client already retries transient GET failures.
    retry: false,
    retryOnMount: false,
  };
}

export function prefetchToday(userId: string) {
  return queryClient.prefetchQuery(todayOptions(userId));
}

export function useTodayView(userId: string) {
  return useQuery({ ...todayOptions(userId), enabled: Boolean(userId) });
}
