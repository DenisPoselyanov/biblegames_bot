/**
 * The single query-key factory for server-owned state (Phase 2 §13.2).
 *
 * Keys are hierarchical so a broad invalidation works: `invalidateQueries({
 * queryKey: queryKeys.me.root() })` drops every `me/*` entry. Self-scoped data
 * still carries the resolved `userId` as the last segment — the API is
 * principal-scoped, but the dev-identity fallback can switch users on one device
 * and a stale cache must not bleed across.
 *
 * Do not duplicate the same object in Context, Zustand, localStorage AND the
 * Query cache (§13.2) — the Query cache is the source of truth for these.
 */
export const queryKeys = {
  me: {
    root: () => ['me'] as const,
    profile: (userId: string) => ['me', 'profile', userId] as const,
    progress: (userId: string) => ['me', 'progress', userId] as const,
    wallet: (userId: string) => ['me', 'wallet', userId] as const,
    stats: (userId: string) => ['me', 'stats', userId] as const,
  },
  learning: {
    root: () => ['learning'] as const,
    today: (userId: string) => ['learning', 'today', userId] as const,
    dailyVerse: (date?: string, translation?: string) => ['learning', 'dailyVerse', date, translation] as const,
    plans: (testament?: string) => ['learning', 'plans', testament ?? null] as const,
    plan: (planId: string) => ['learning', 'plan', planId] as const,
    experience: (userId: string) => ['learning', 'experience', userId] as const,
    planProgress: (userId: string, planId?: string) =>
      planId ? ['learning', 'planProgress', userId, planId] as const : ['learning', 'planProgress', userId] as const,
    modules: () => ['learning', 'module'] as const,
    module: (moduleId: string) => ['learning', 'module', moduleId] as const,
    lesson: (lessonId: string) => ['learning', 'lesson', lessonId] as const,
    search: (q: string, testament?: string) => ['learning', 'search', q, testament ?? null] as const,
    reviewDue: (userId: string) => ['learning', 'reviewDue', userId] as const,
  },
  practice: {
    root: () => ['practice'] as const,
    session: (sessionId: string) => ['practice', 'session', sessionId] as const,
  },
  content: {
    root: () => ['content'] as const,
    /** The published content set is immutable per version — cache it hard. */
    publishedVersion: () => ['content', 'publishedVersion'] as const,
  },
  kahoot: {
    root: () => ['kahoot'] as const,
    room: (roomId: string) => ['kahoot', 'room', roomId] as const,
  },
  studio: {
    root: () => ['studio'] as const,
    identity: (userId: string) => ['studio', 'identity', userId] as const,
    jobs: (filter?: string) => ['studio', 'jobs', filter ?? null] as const,
    job: (jobId: string) => ['studio', 'job', jobId] as const,
    dashboard: () => ['studio', 'dashboard'] as const,
    review: (statuses?: string) => ['studio', 'review', statuses ?? null] as const,
    reviewItem: (type: string, revisionId: string) => ['studio', 'review-item', type, revisionId] as const,
    library: () => ['studio', 'library'] as const,
    releases: () => ['studio', 'releases'] as const,
    setVersion: (setId: string, version: number) => ['studio', 'set-version', setId, version] as const,
    activity: (action?: string) => ['studio', 'activity', action ?? null] as const,
    settings: () => ['studio', 'settings'] as const,
    quality: () => ['studio', 'quality'] as const,
    reportGroups: (closed: boolean) => ['studio', 'report-groups', closed] as const,
    reportDetail: (type: string, entityId: string) => ['studio', 'report-detail', type, entityId] as const,
    golden: () => ['studio', 'golden'] as const,
    assessmentQueue: (filter: string) => ['studio', 'assessment-queue', filter] as const,
    assessmentSummary: () => ['studio', 'assessment-summary'] as const,
    calibration: () => ['studio', 'calibration'] as const,
  },
} as const;

/**
 * Key prefixes whose payload may be persisted to disk (§13.3): the last server
 * snapshot and published immutable content. Everything else — and in particular
 * wallet / rank / current competitive result — is memory-only and is never
 * trusted solely from local cache.
 */
export const OFFLINE_CACHEABLE_PREFIXES = [
  ['me', 'profile'],
  ['content', 'publishedVersion'],
] as const;

export function isOfflineCacheable(key: readonly unknown[]): boolean {
  return OFFLINE_CACHEABLE_PREFIXES.some((prefix) =>
    prefix.every((segment, i) => key[i] === segment),
  );
}
