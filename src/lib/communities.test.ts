import { expect, it } from 'vitest';
import { CommunityManager } from './communities';

it('reads the profile friend count without creating a social account', () => {
  const manager = new CommunityManager();
  expect(manager.getFriendCount('first')).toBe(0);
  expect(manager.getSystemStats().totalUsers).toBe(0);
  manager.addFriend('first', 'second');
  expect(manager.getFriendCount('first')).toBe(1);
});
