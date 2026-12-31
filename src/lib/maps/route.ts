/**
 * The curve of a route leg: Catmull-Rom through its points, as cubic Béziers.
 * MapView draws it, the label layout and the tests sample it.
 */
import type { Point } from './projection';

const TENSION = 1 / 7;

type Segment = [Point, Point, Point, Point];

function segments(points: Point[]): Segment[] {
  return points.slice(0, -1).map((p1, i) => {
    const p0 = points[i - 1] ?? p1;
    const p2 = points[i + 1];
    const p3 = points[i + 2] ?? p2;
    return [
      p1,
      [p1[0] + (p2[0] - p0[0]) * TENSION, p1[1] + (p2[1] - p0[1]) * TENSION],
      [p2[0] - (p3[0] - p1[0]) * TENSION, p2[1] - (p3[1] - p1[1]) * TENSION],
      p2,
    ];
  });
}

export function smoothPath(points: Point[]): string {
  return segments(points).reduce(
    (d, [, c1, c2, end]) => `${d}C${c1[0]} ${c1[1]} ${c2[0]} ${c2[1]} ${end[0]} ${end[1]}`,
    `M${points[0][0]} ${points[0][1]}`,
  );
}

/** Points along the drawn curve. */
export function samplePath(points: Point[], perSegment = 24): Point[] {
  const at = ([a, b, c, d]: Segment, t: number, axis: 0 | 1) =>
    (1 - t) ** 3 * a[axis] + 3 * (1 - t) ** 2 * t * b[axis] + 3 * (1 - t) * t ** 2 * c[axis] + t ** 3 * d[axis];
  return [
    points[0],
    ...segments(points).flatMap((segment) =>
      Array.from({ length: perSegment }, (_, i): Point => {
        const t = (i + 1) / perSegment;
        return [at(segment, t, 0), at(segment, t, 1)];
      }),
    ),
  ];
}
