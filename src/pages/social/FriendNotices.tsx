import { useQueryClient } from '@tanstack/react-query';
import { useAuthSession } from '../../context/AuthSessionContext';
import { useEffect } from 'react';
import { useToast } from '../../components/Toast';
import { getKahootSocket } from '../../lib/kahootSocket';
import { socialEnabled } from './useFriends';

export default function FriendNotices() {
  const client = useQueryClient();
  const { userId } = useAuthSession();
  const { showToast } = useToast();
  useEffect(() => {
    if (!socialEnabled()) return;
    const socket = getKahootSocket();
    const notice = (event: string) => {
      if (event === 'invite') showToast('Запрошення до гри · Відкрийте «Друзі» в профілі', 'info');
      if (event === 'request') showToast('Нова заявка в друзі · Перегляньте у профілі', 'info');
      if (event === 'duel') showToast('Друг викликав вас на дуель · Відкрийте «Виклики»', 'info');
      if (event === 'duel_done') showToast('Друг зіграв вашу дуель · Подивіться результат', 'info');
      if (event === 'accept') showToast('Вашу заявку в друзі прийнято', 'success');
    };
    const refresh = () => { void client.invalidateQueries({ queryKey: ['friends', userId] }); };
    socket.on('friends_updated', refresh);
    socket.on('connect', refresh);
    socket.on('friend_notice', notice);
    return () => {
      socket.off('friend_notice', notice);
      socket.off('friends_updated', refresh);
      socket.off('connect', refresh);
    };
  }, [showToast, client, userId]);
  return null;
}
