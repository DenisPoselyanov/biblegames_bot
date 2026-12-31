import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { duelReply, type DuelAction, type DuelList, type DuelView } from '../../../contracts/api/duels';
import { getThemeById } from '../../data/themes';
import { useAuthSession } from '../../context/AuthSessionContext';
import { getKahootSocket } from '../../lib/kahootSocket';
import { duelsEnabled } from './duelsEnabled';

async function send(action: DuelAction): Promise<DuelList | DuelView> {
  const reply = await getKahootSocket().timeout(7000).emitWithAck('duels', action)
    .catch(() => { throw new Error('Сервер недоступний. Спробуйте ще раз.'); });
  const result = duelReply.parse(reply);
  if (!result.ok) throw new Error(result.error === 'rate_limited' ? 'Зачекайте трохи й повторіть.' : result.error);
  return result.result;
}

export const themeTitle = (id: string | null) => id ? getThemeById(id)?.title ?? 'Тема' : 'Випадкові питання';

/** Keys live under `friends`, so `friends_updated` from the server refreshes them too. */
export function useDuels() {
  const { userId } = useAuthSession();
  return useQuery({
    queryKey: ['friends', userId, 'duels'],
    enabled: duelsEnabled(),
    queryFn: async () => {
      const result = await send({ type: 'list' });
      if (!('duels' in result)) throw new Error('Список недоступний');
      return result;
    },
    refetchOnMount: 'always',
    retry: false,
  });
}

export function useDuel(id: string) {
  const { userId } = useAuthSession();
  return useQuery({
    queryKey: ['friends', userId, 'duel', id],
    queryFn: async () => {
      const result = await send({ type: 'open', id });
      if (!('questions' in result)) throw new Error('Дуель недоступна');
      return result;
    },
    refetchOnMount: 'always',
    retry: false,
  });
}

export function useDuelAction() {
  const { userId } = useAuthSession();
  const client = useQueryClient();
  return useMutation({
    mutationFn: send,
    onSuccess: result => {
      if ('questions' in result) client.setQueryData(['friends', userId, 'duel', result.id], result);
      else client.setQueryData(['friends', userId, 'duels'], result);
    },
  });
}
