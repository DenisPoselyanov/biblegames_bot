import { useQuery } from '@tanstack/react-query';
import { friendReply, type FriendAction } from '../../../contracts/api/friends';
import { useAuthSession } from '../../context/AuthSessionContext';
import { getKahootSocket } from '../../lib/kahootSocket';
import { isFeatureEnabled } from '../../lib/flags';
import { hasApi } from '../../lib/apiClient';

export const socialEnabled = () => hasApi() && isFeatureEnabled('designSystemV2') && isFeatureEnabled('journeyProfile');

export const ratingsEnabled = () => socialEnabled() && isFeatureEnabled('friendRatings');

export async function sendFriendAction(action: FriendAction) {
  const socket = getKahootSocket();
  if (!socket.connected && !['view', 'list', 'rating', 'meet'].includes(action.type)) throw new Error('Немає з’єднання з грою.');
  const reply = await socket.timeout(7000).emitWithAck('friends', action)
    .catch(() => { throw new Error('Сервер недоступний. Спробуйте ще раз.'); });
  const result = friendReply.parse(reply);
  if (!result.ok) throw new Error(result.error === 'rate_limited' ? 'Зачекайте трохи й повторіть.' : result.error);
  return result.result;
}

export function useFriends(enabled = true) {
  const { userId } = useAuthSession();
  const active = enabled && socialEnabled();
  return useQuery({
    queryKey: ['friends', userId, 'inbox'],
    enabled: active,
    queryFn: async () => {
      const data = await sendFriendAction({ type: 'list' });
      if (!('contacts' in data)) throw new Error('Список недоступний');
      return data;
    },
    refetchInterval: q => q.state.data?.contacts.some(c => c.invitation) ? 30_000 : false,
    refetchOnMount: 'always',
    retry: false,
  });
}

export function useRating(enabled: boolean) {
  const { userId } = useAuthSession();
  return useQuery({
    queryKey: ['friends', userId, 'rating'],
    enabled: enabled && ratingsEnabled(),
    queryFn: async () => {
      const data = await sendFriendAction({ type: 'rating' });
      if (!('rows' in data)) throw new Error('Рейтинг недоступний');
      return data;
    },
    refetchOnMount: 'always',
    retry: false,
  });
}
