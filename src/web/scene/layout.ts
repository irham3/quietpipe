/** Where the three objects and both pipes stand, in CSS pixels of the hero box. The labels read the same numbers. */
export interface Point { x: number; y: number }
export interface Spot extends Point { angle: number }

export interface Layout {
  width: number;
  height: number;
  /** Phones stack the path from top to bottom; everything else runs left to right. */
  stacked: boolean;
  scale: number;
  radius: number;
  wallet: Point;
  mix: Point;
  server: Point;
  deskTop: number;
  /** Straight pipe through the mix, and the one that goes around it. */
  through: readonly Point[];
  around: readonly Point[];
  bend: number;
}

/** Object sizes at scale 1. */
export const SIZE = { wallet: { w: 230, h: 166 }, mix: { w: 330, h: 150 }, server: { w: 168, h: 200 } } as const;

export function layoutFor(width: number, height: number, copyBottom: number): Layout {
  if (width < 640) {
    const deskTop = height - 44;
    const top = copyBottom + 22;
    const scale = Math.min((deskTop - top) / 860, 0.6);
    const x = 100;
    const wallet = { x, y: top + SIZE.wallet.h * scale * 0.5 + 14 * scale };
    const server = { x, y: deskTop - (SIZE.server.h / 2) * scale };
    const mix = { x, y: (wallet.y + server.y) / 2 - 8 * scale };
    const lane = 17;
    return {
      width, height, stacked: true, scale, radius: 9, wallet, mix, server, deskTop, bend: 20,
      through: [wallet, server],
      around: [wallet, { x: lane, y: wallet.y }, { x: lane, y: server.y }, server],
    };
  }
  const front = height < 520 ? 88 : 158;
  const deskTop = height - front;
  const spread = Math.min(width * 0.355, 560);
  const scale = Math.min((deskTop - copyBottom - 14) / 292, spread / 345, 1.25);
  const pipe = deskTop - 100 * scale;
  const over = deskTop - 268 * scale;
  const middle = width / 2;
  return {
    width, height, stacked: false, scale, radius: Math.max(17 * scale, 8), deskTop, bend: 54 * scale,
    wallet: { x: middle - spread, y: deskTop - (SIZE.wallet.h / 2) * scale },
    mix: { x: middle, y: pipe },
    server: { x: middle + spread, y: deskTop - (SIZE.server.h / 2) * scale },
    through: [{ x: middle - spread, y: pipe }, { x: middle + spread, y: pipe }],
    around: [{ x: middle - spread, y: pipe }, { x: middle - spread, y: over }, { x: middle + spread, y: over }, { x: middle + spread, y: pipe }],
  };
}

type Piece = { length: number; at: (d: number) => Spot };

/** A line through `points` with its corners rounded; returns the spot at `t` from 0 to 1. */
export function follow(points: readonly Point[], bend: number): (t: number) => Spot {
  const pieces: Piece[] = [];
  const line = (from: Point, to: Point) => {
    const length = Math.hypot(to.x - from.x, to.y - from.y);
    const [ux, uy] = [(to.x - from.x) / length, (to.y - from.y) / length];
    pieces.push({ length, at: (d) => ({ x: from.x + ux * d, y: from.y + uy * d, angle: Math.atan2(-uy, ux) }) });
  };
  const toward = (from: Point, to: Point, by: number): Point => {
    const length = Math.hypot(to.x - from.x, to.y - from.y);
    return { x: from.x + ((to.x - from.x) / length) * by, y: from.y + ((to.y - from.y) / length) * by };
  };
  const first = points[0] ?? { x: 0, y: 0 };
  let from = first;
  points.slice(1).forEach((corner, i) => {
    const next = points[i + 2];
    if (!next) {
      line(from, corner);
      return;
    }
    const start = toward(corner, from, bend);
    const end = toward(corner, next, bend);
    line(from, start);
    // Quadratic corner: close enough to an arc at these sizes.
    const at = (d: number): Spot => {
      const t = d / (bend * 1.62);
      const u = 1 - t;
      const [dx, dy] = [2 * u * (corner.x - start.x) + 2 * t * (end.x - corner.x), 2 * u * (corner.y - start.y) + 2 * t * (end.y - corner.y)];
      return { x: u * u * start.x + 2 * u * t * corner.x + t * t * end.x, y: u * u * start.y + 2 * u * t * corner.y + t * t * end.y, angle: Math.atan2(-dy, dx) };
    };
    pieces.push({ length: bend * 1.62, at });
    from = end;
  });
  const total = pieces.reduce((sum, piece) => sum + piece.length, 0);
  return (t) => {
    let d = Math.min(Math.max(t, 0), 1) * total;
    for (const piece of pieces) {
      if (d <= piece.length || piece === pieces.at(-1)) return piece.at(Math.min(d, piece.length));
      d -= piece.length;
    }
    return { ...first, angle: 0 };
  };
}
