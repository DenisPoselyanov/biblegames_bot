/** Equal points share a place. */
export const placeOf = (all: number[], points: number) => 1 + all.filter(other => other > points).length;
