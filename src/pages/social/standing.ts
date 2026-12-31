/** Equal points share a place. */
export const placeOf = (all: number[], points: number) => 1 + all.filter(other => other > points).length;

/** «Лишилося 5 год» for a duel deadline. */
export function timeLeft(until: number, now = Date.now()): string {
  const minutes = Math.max(0, Math.round((until - now) / 60_000));
  return minutes >= 60 ? `Лишилося ${Math.floor(minutes / 60)} год` : `Лишилося ${minutes} хв`;
}
