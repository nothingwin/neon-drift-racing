// NEON DRIFT RACING — track.js
// The racing line: a Catmull-Rom spline through a circuit's control points,
// sampled into a dense polyline with cumulative distance. Cars live in
// (s, d) space — distance along the line and lateral offset — so laps,
// positions, off-track checks and the minimap all read off one structure.

export function buildTrack(def) {
  const pts = def.points;
  const n = pts.length;
  const samples = [];
  const SEGMENTS = 24; // spline samples between each pair of control points

  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    for (let j = 0; j < SEGMENTS; j++) {
      const t = j / SEGMENTS;
      const t2 = t * t;
      const t3 = t2 * t;
      const x =
        0.5 *
        (2 * p1[0] +
          (-p0[0] + p2[0]) * t +
          (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 +
          (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
      const y =
        0.5 *
        (2 * p1[1] +
          (-p0[1] + p2[1]) * t +
          (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 +
          (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
      samples.push({ x, y });
    }
  }

  // Cumulative distance + tangent + normal per sample.
  let total = 0;
  for (let i = 0; i < samples.length; i++) {
    const a = samples[i];
    const b = samples[(i + 1) % samples.length];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    a.dist = total;
    a.tx = dx / len;
    a.ty = dy / len;
    a.nx = -a.ty;
    a.ny = a.tx;
    total += len;
  }

  return {
    def,
    samples,
    total,
    roadHalf: def.roadWidth / 2,
    // Sample index for a distance s (wrapped).
    indexAt(s) {
      const wrapped = ((s % total) + total) % total;
      let lo = 0;
      let hi = samples.length - 1;
      while (lo < hi) {
        const mid = (lo + hi + 1) >> 1;
        if (samples[mid].dist <= wrapped) lo = mid;
        else hi = mid - 1;
      }
      return lo;
    },
    // World position of track point (s, d).
    pointAt(s, d, out) {
      const i = this.indexAt(s);
      const a = samples[i];
      const b = samples[(i + 1) % samples.length];
      const segLen = (b.dist - a.dist + total) % total || 1;
      const f = Math.min(1, Math.max(0, (((s % total) + total) % total - a.dist) / segLen));
      const x = a.x + (b.x - a.x) * f + a.nx * d;
      const y = a.y + (b.y - a.y) * f + a.ny * d;
      const ang = Math.atan2(a.ty, a.tx);
      if (out) {
        out.x = x;
        out.y = y;
        out.angle = ang;
        return out;
      }
      return { x, y, angle: ang };
    },
    // Curvature ahead of distance s (signed, per world unit). AI brakes on it.
    curvatureAt(s, lookAhead) {
      const i0 = this.indexAt(s);
      const i1 = this.indexAt(s + lookAhead);
      const a0 = Math.atan2(samples[i0].ty, samples[i0].tx);
      const a1 = Math.atan2(samples[i1].ty, samples[i1].tx);
      let d = a1 - a0;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      return d / Math.max(1, lookAhead);
    },
    // Nearest (s, d) for a world point — used for respawn and off-track checks.
    nearest(x, y) {
      let best = null;
      let bestDist = Infinity;
      for (let i = 0; i < samples.length; i += 2) {
        const p = samples[i];
        const dx = x - p.x;
        const dy = y - p.y;
        const dd = dx * dx + dy * dy;
        if (dd < bestDist) {
          bestDist = dd;
          best = i;
        }
      }
      const p = samples[best];
      const dx = x - p.x;
      const dy = y - p.y;
      return { s: p.dist, d: dx * p.nx + dy * p.ny, dist: Math.sqrt(bestDist) };
    },
  };
}

// Fit the whole circuit inside the canvas with a margin for the HUD.
export function trackViewport(track, viewW, viewH, margin) {
  const m = margin ?? 66;
  const sx = (viewW - m * 2) / track.def.world.w;
  const sy = (viewH - m * 2 - 40) / track.def.world.h;
  const scale = Math.min(sx, sy);
  const ox = (viewW - track.def.world.w * scale) / 2;
  const oy = 54 + (viewH - 54 - track.def.world.h * scale) / 2;
  return { scale, ox, oy };
}

// Deterministic PRNG (mulberry32) so staged screenshots render identically.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function random() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
