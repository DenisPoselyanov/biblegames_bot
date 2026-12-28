import { randomUUID } from 'node:crypto';
import type { Contact, FriendAction, FriendInbox, PlayerCard, Relation, StoredSettings } from '../../contracts/api/friends';
import { awardsFrom, honorsFrom, type RatingView } from '../../contracts/schemas/competition';
import { choices } from '../../design/profile-kit/catalog.mjs';
import { experienceFor, identityFor } from '../domains/learning/experience';
import type { LearningRepositories } from '../domains/learning/repository';
import type { Competition } from './competitionService';
import { journeyMilestones } from './learningService';

export interface SocialAccount {
  id: string;
  owner: string;
  settings: StoredSettings;
}
export interface Edge {
  from: string;
  to: string;
  status: 'pending' | 'friends' | 'blocked';
  invite?: Invite | null;
}
export interface FriendStore {
  account(owner: string): Promise<SocialAccount>;
  find(id: string): Promise<SocialAccount | undefined>;
  save(id: string, settings: StoredSettings): Promise<void>;
  contacts(id: string): Promise<Array<{ account: SocialAccount; edge: Edge }>>;
  edge(id: string, other: string): Promise<Edge | undefined>;
  change(id: string, other: string, fn: (edge?: Edge) => Edge | undefined): Promise<void>;
}

export function newAccount(owner: string): SocialAccount {
  const id = randomUUID();
  return { id, owner, settings: { alias: 'Мандрівник ' + id.slice(0, 6), visibility: 'basic', look: null } };
}

export function edgeKey(a: string, b: string) {
  return [a, b].sort().join(':');
}

export class SocialError extends Error {}

function stateOf(me: string, edge?: Edge): Relation {
  if (!edge) return 'none';
  if (edge.status === 'blocked' && edge.from !== me) throw new SocialError('Профіль недоступний');
  if (edge.status === 'pending') return me === edge.from ? 'outgoing' : 'incoming';
  return edge.status;
}

export function transition(me: string, other: string, action: FriendAction['type'], current?: Edge): Edge | undefined {
  const state = stateOf(me, current);
  if (action === 'request' && state === 'none') return { from: me, to: other, status: 'pending' };
  if (action === 'accept' && state === 'incoming') return { from: other, to: me, status: 'friends' };
  if (action === 'block') return { from: me, to: other, status: 'blocked' };
  if ((action === 'cancel' && state === 'outgoing') || (action === 'decline' && state === 'incoming') ||
      (action === 'remove' && state === 'friends') || (action === 'unblock' && state === 'blocked')) return undefined;
  throw new SocialError('Стан заявки змінився. Оновіть список друзів.');
}

interface Invite { from: string; code: string; expires: number; roomId: string }

export function createFriendService(store: FriendStore, learning: LearningRepositories,
  lobby: (code: string, owner: string, recipient?: string) => string | undefined,
  notify: (owner: string, event?: FriendAction['type']) => void,
  competition?: Competition) {
  function valid(invite: Invite) {
    return invite.expires > Date.now() && lobby(invite.code, invite.from) === invite.roomId;
  }

  function contact(me: SocialAccount, account: SocialAccount, edge?: Edge): Contact {
    const relation = me.id === account.id ? 'self' : stateOf(me.id, edge);
    const invite = edge?.invite;
    const invitation = relation === 'friends' && invite && valid(invite)
      ? { incoming: invite.from !== me.id, code: invite.code, expires: invite.expires } : null;
    return { id: account.id, alias: account.settings.alias, relation, invitation };
  }

  async function inbox(me: SocialAccount): Promise<FriendInbox> {
    const records = await store.contacts(me.id);
    const contacts = records.filter(({ edge }) => edge.status !== 'blocked' || edge.from === me.id)
      .map(({ account, edge }) => contact(me, account, edge));
    return { id: me.id, settings: me.settings, contacts };
  }

  async function medals(owner: string) {
    const plan = 'journey-second-chance';
    const sizes = new Map<string, number>();
    let completed = 0;
    for (const module of await learning.modules.listByPlan(plan)) {
      if (module.status !== 'published') continue;
      const ids = (await learning.lessons.listByModule(module.id)).filter(l => l.status === 'published').map(l => l.id);
      const done = await learning.lessonSessions.completedIds(owner, ids);
      if (done.length === ids.length) sizes.set(module.id, ids.length);
      completed += done.length;
    }
    return journeyMilestones(plan, completed, sizes);
  }

  function allowed(look: StoredSettings['look'], count: number) {
    if (!look) return false;
    const { unlocks, level } = experienceFor(count);
    return (Object.keys(look) as (keyof typeof look)[]).every(slot => Object.hasOwn(choices[slot], look[slot]))
      && !unlocks.some(item => item.level > level && look[item.slot] === item.id);
  }

  function ratings() {
    if (!competition) throw new SocialError('Рейтинг зараз недоступний');
    return competition;
  }

  async function share(owner: string) {
    for (const { account, edge } of await store.contacts(owner)) {
      if (edge.status !== 'blocked') notify(account.owner);
    }
  }

  /** The cups and title the owner chose to show; cards still open if ratings fail. */
  async function showcase(account: SocialAccount) {
    const trophies = await competition?.cups(account.id).catch(() => []) ?? [];
    const chosen = account.settings.showcase ?? [];
    const earned = awardsFrom(trophies);
    const honor = honorsFrom(trophies).find(title => title === account.settings.honor) ?? null;
    return { awards: chosen.flatMap(id => earned.find(a => a.id === id) ?? []), honor };
  }

  async function perform(owner: string, action: FriendAction): Promise<FriendInbox | PlayerCard | RatingView> {
    const me = await store.account(owner);
    if (action.type === 'list') return inbox(me);
    if (action.type === 'settings') {
      if (action.settings.look && !allowed(action.settings.look, await learning.lessonSessions.countDistinctCompleted(owner))) {
        throw new SocialError('Оберіть доступне оформлення.');
      }
      const settings = { ...me.settings, ...action.settings };
      await store.save(me.id, settings);
      await share(me.id);
      notify(owner);
      return inbox({ ...me, settings });
    }
    if (action.type === 'rating') return ratings().view(me.id);
    if (action.type === 'compete') {
      await store.save(me.id, { ...me.settings, compete: action.on });
      await share(me.id);
      notify(owner);
      return ratings().view(me.id);
    }
    if (action.type === 'showcase') {
      const trophies = await ratings().cups(me.id);
      const earned = awardsFrom(trophies).map(a => a.id);
      if (action.awards.some(id => !earned.includes(id)) ||
          (action.honor && !honorsFrom(trophies).includes(action.honor as never))) {
        throw new SocialError('Цю нагороду ще не здобуто.');
      }
      await store.save(me.id, { ...me.settings, showcase: [...new Set(action.awards)], honor: action.honor });
      await share(me.id);
      notify(owner);
      return ratings().view(me.id);
    }
    const target = await store.find(action.id);
    if (!target) throw new SocialError('Профіль недоступний');
    if (action.type === 'view') {
      const card = contact(me, target, await store.edge(me.id, target.id));
      if (card.relation === 'blocked') throw new SocialError('Профіль недоступний');
      const { visibility, look } = target.settings;
      const full = visibility === 'everyone' ||
        (visibility === 'friends' && ['self', 'friends'].includes(card.relation));
      const count = await learning.lessonSessions.countDistinctCompleted(target.owner);
      return { ...card, journey: identityFor(count), look: full && allowed(look, count) ? look : null,
        medals: full ? await medals(target.owner) : [],
        ...(full ? await showcase(target) : { awards: [], honor: null }) };
    }
    if (target.id === me.id) throw new SocialError('Це ваш профіль');
    // Judge finished weeks while the circle still is what it was back then.
    if (['accept', 'remove', 'block'].includes(action.type)) {
      for (const id of [me.id, target.id]) await competition?.settle(id).catch(() => undefined);
    }
    await store.change(me.id, target.id, current => {
      if (action.type !== 'invite' && action.type !== 'dismiss' && action.type !== 'revoke') {
        return transition(me.id, target.id, action.type, current);
      }
      if (current?.status !== 'friends') throw new SocialError('Доступно лише друзям');
      if (action.type === 'invite') {
        const roomId = lobby(action.code, me.id, target.id);
        if (!roomId) throw new SocialError('Перевірте, чи ви ведучий і чи друг ще не в кімнаті.');
        if (current.invite && valid(current.invite)) throw new SocialError('Запрошення вже активне');
        return { ...current, invite: { from: me.id, code: action.code, roomId, expires: Date.now() + 600_000 } };
      }
      if (!current.invite || (current.invite.from === me.id) !== (action.type === 'revoke')) {
        throw new SocialError('Запрошення недоступне');
      }
      return { ...current, invite: null };
    });
    notify(target.owner, action.type);
    notify(owner);
    return inbox(me);
  }
  async function joined(owner: string, code: string) {
    const me = await store.account(owner);
    for (const { edge, account } of await store.contacts(me.id)) {
      if (edge.invite?.code !== code || edge.invite.from === me.id) continue;
      const { roomId } = edge.invite;
      await store.change(me.id, account.id, current => current?.invite?.roomId === roomId
        ? { ...current, invite: null } : current);
      notify(account.owner);
      notify(owner);
    }
  }
  return { perform, joined };
}
