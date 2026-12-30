'use strict';
/**
 * Coarse versions of the meshes in an asset file: for the floor mirror, for fighters and weapons a few metres away and for shadows (used by repack.js).
 *
 * A version adds no geometry. It says for every corner of the mesh which corner takes its place; triangles that end up with two corners in one spot are
 * gone. A corner may also move to the spot of another one and keep its own normal and its place in the pictures; that is how bevels vanish and leave a
 * sharp edge. In the file:
 *
 *   mesh.lo = [{ e: <metres it may stray>, m: <stream u16, one per corner: the corner in its place>,
 *                c: <stream u16>, p: <stream u16> }, ...]        corners from nv on: corner c[i] in the spot of corner p[i]
 *   mesh.far = { the same }                                       for the parts of a court that are more than some ten metres away
 *   mesh.lo[0].s = <stream u16>                                   one bit per triangle of a court: it belongs to a small piece, which a mirror far away
 *                                                                 need not show
 *
 * Still meshes of a court carry one version `lo`, for the mirror, and `far`; everything else three: near, far and shadow (which is about the outline only).
 * The game works without any of this (scene.js and assets.js then make plainer versions themselves), it only draws more triangles.
 */
var VERSION = 3;

/**
 * Simplify a mesh by drawing points into neighbours, cheapest first, as long as nothing strays too far from the original.
 *   m  { nv, ib, Q [xyz as stored], P [xyz], N [xyz], T [uv], L [light map uv] or null, C [rgba], E [sway 0..1] or null, B [joints x4, weights x4] or null }
 *   o  { err    metres between old corners and the new surface       rim  the same along open edges
 *        slide  how far a corner may go that has no partner there    turn least cosine between old and new direction of a triangle
 *        nrm    the same for shading normals                         tilt  angle x width of the triangle for them: broad faces must keep their light
 *        uv, lm metres that pictures and baked light may shift
 *        col    steps of 255 a vertex colour may be off              tint  the same x width of the triangle, if broad faces matter
 *        bend   share of the bones that may differ                   plain only the outline counts }
 * Returns { to, c, p } as in the file and the number of triangles left.
 */
function coarsen(m, o) {
  const nv = m.nv, nt = m.ib.length / 3, P = m.P, T = Int32Array.from(m.ib), dead = new Uint8Array(nt);
  // corners in one spot form a point. src = whose normal and pictures a corner has (copies come behind the old ones), into = where it went
  const key = new Map(), pt = new Array(nv), src = new Array(nv), into = new Array(nv).fill(-1), held = new Array(nv).fill(null), first = [];
  for (let i = 0; i < nv; i++) {
    const k = m.Q[i * 3] * 4294967296 + m.Q[i * 3 + 1] * 65536 + m.Q[i * 3 + 2]; let p = key.get(k);
    if (p === undefined) { key.set(k, p = first.length); first.push(i); }
    pt[i] = p; src[i] = i;
  }
  const np = first.length, X = new Float64Array(np), Y = new Float64Array(np), Z = new Float64Array(np), at = Array.from({ length: np }, () => []);
  // here = corners in a spot, also those whose triangles are all gone; lost = old points whose own side of an edge is gone: only their distance counts
  const here = Array.from({ length: np }, () => []), lost = new Array(np).fill(null);
  for (let i = 0; i < nv; i++) here[pt[i]].push(i);
  for (let i = 0; i < np; i++) { X[i] = P[first[i] * 3]; Y[i] = P[first[i] * 3 + 1]; Z[i] = P[first[i] * 3 + 2]; }
  // open edges, and those where more than two triangles meet: point -> its neighbours along them; skipped = points such an edge has left out
  const rim = new Map(), count = new Map(), skipped = new Map();
  for (let t = 0; t < nt; t++) {
    const q = [pt[T[t * 3]], pt[T[t * 3 + 1]], pt[T[t * 3 + 2]]];
    if (q[0] === q[1] || q[1] === q[2] || q[2] === q[0]) { dead[t] = 1; continue; }
    for (let k = 0; k < 3; k++) { const a = q[k], b = q[(k + 1) % 3], e = a < b ? a * np + b : b * np + a; at[a].push(t); count.set(e, (count.get(e) || 0) + (a < b ? 1 : 1025)); }
  }
  const tie = (a, b) => { let s = rim.get(a); if (!s) rim.set(a, s = new Set()); s.add(b); };
  for (const [e, n] of count) if (n !== 1026) { const a = Math.floor(e / np), b = e % np; tie(a, b); tie(b, a); }

  const was = [0, 0, 0, 0], now = [0, 0, 0, 0], now2 = [0, 0, 0, 0];
  function face(n, a, b, c) {
    const ux = X[b] - X[a], uy = Y[b] - Y[a], uz = Z[b] - Z[a], vx = X[c] - X[a], vy = Y[c] - Y[a], vz = Z[c] - Z[a];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = Math.sqrt(x * x + y * y + z * z);
    n[0] = x / (l || 1); n[1] = y / (l || 1); n[2] = z / (l || 1); n[3] = l;
  }
  /** Smallest height of a triangle. */
  function width(a, b, c) {
    face(now2, a, b, c);
    return now2[3] / (Math.max(Math.hypot(X[b] - X[a], Y[b] - Y[a], Z[b] - Z[a]), Math.hypot(X[c] - X[b], Y[c] - Y[b], Z[c] - Z[b]), Math.hypot(X[a] - X[c], Y[a] - Y[c], Z[a] - Z[c])) || 1);
  }
  function toEdge(p, a, b) {
    const ux = X[b] - X[a], uy = Y[b] - Y[a], uz = Z[b] - Z[a], x = X[p] - X[a], y = Y[p] - Y[a], z = Z[p] - Z[a], l = ux * ux + uy * uy + uz * uz;
    const t = l ? Math.max(0, Math.min(1, (x * ux + y * uy + z * uz) / l)) : 0;
    return Math.hypot(x - ux * t, y - uy * t, z - uz * t);
  }

  /** Cost (about 1 = at the limits) of showing old corner x by the triangles in list (three corners each), or -1. */
  function fit(x, list, far) {
    let best = 1e9, A = 0, B = 0, C = 0, bv = 0, bw = 0;
    const x0 = P[x * 3], y0 = P[x * 3 + 1], z0 = P[x * 3 + 2];
    for (let i = 0; i < list.length; i += 3) {
      const a = pt[list[i]], b = pt[list[i + 1]], c = pt[list[i + 2]], ax = X[a], ay = Y[a], az = Z[a];
      const bx = X[b] - ax, by = Y[b] - ay, bz = Z[b] - az, cx = X[c] - ax, cy = Y[c] - ay, cz = Z[c] - az, px = x0 - ax, py = y0 - ay, pz = z0 - az;
      // nearest point of the triangle: a corner, an edge or the inside
      const d1 = bx * px + by * py + bz * pz, d2 = cx * px + cy * py + cz * pz, qx = px - bx, qy = py - by, qz = pz - bz, rx = px - cx, ry = py - cy, rz = pz - cz;
      const d3 = bx * qx + by * qy + bz * qz, d4 = cx * qx + cy * qy + cz * qz, d5 = bx * rx + by * ry + bz * rz, d6 = cx * rx + cy * ry + cz * rz;
      const vc = d1 * d4 - d3 * d2, vb = d5 * d2 - d1 * d6, va = d3 * d6 - d5 * d4; let v = 0, w = 0;
      if (d1 <= 0 && d2 <= 0); else if (d3 >= 0 && d4 <= d3) v = 1; else if (vc <= 0 && d1 >= 0 && d3 <= 0) v = d1 / (d1 - d3);
      else if (d6 >= 0 && d5 <= d6) w = 1; else if (vb <= 0 && d2 >= 0 && d6 <= 0) w = d2 / (d2 - d6);
      else if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { w = (d4 - d3) / (d4 - d3 + d5 - d6); v = 1 - w; } else { const q = 1 / (va + vb + vc); v = vb * q; w = vc * q; }
      const ex = px - bx * v - cx * w, ey = py - by * v - cy * w, ez = pz - bz * v - cz * w, e = ex * ex + ey * ey + ez * ez;
      if (e < best) { best = e; A = list[i]; B = list[i + 1]; C = list[i + 2]; bv = v; bw = w; }
    }
    best = Math.sqrt(best) / o.err;
    if (!(best <= 1)) return -1;
    let cost = best;
    if (far) return cost;
    const u = 1 - bv - bw, a = src[A], b = src[B], c = src[C];
    if (!o.plain) {
      const pa = pt[A], pb = pt[B], pc = pt[C], len = Math.hypot(X[pb] - X[pa], Y[pb] - Y[pa], Z[pb] - Z[pa]) + Math.hypot(X[pc] - X[pa], Y[pc] - Y[pa], Z[pc] - Z[pa]);
      for (let k = 0; k < 2; k++) {                  // how far the pictures slip, in metres on the surface
        const M = k ? m.L : m.T, most = k ? o.lm : o.uv; if (!M) continue;
        const d = Math.hypot(M[a * 2] * u + M[b * 2] * bv + M[c * 2] * bw - M[x * 2], M[a * 2 + 1] * u + M[b * 2 + 1] * bv + M[c * 2 + 1] * bw - M[x * 2 + 1]);
        if (d < 2e-5) continue;
        const s = Math.hypot(M[b * 2] - M[a * 2], M[b * 2 + 1] - M[a * 2 + 1]) + Math.hypot(M[c * 2] - M[a * 2], M[c * 2 + 1] - M[a * 2 + 1]), slip = s > 1e-6 ? d / s * len : 1e9;
        if (slip > most) return -1;
        cost += slip / most * 0.3;
      }
      const N = m.N, x1 = N[a * 3] * u + N[b * 3] * bv + N[c * 3] * bw, y1 = N[a * 3 + 1] * u + N[b * 3 + 1] * bv + N[c * 3 + 1] * bw, z1 = N[a * 3 + 2] * u + N[b * 3 + 2] * bv + N[c * 3 + 2] * bw;
      const dn = (x1 * N[x * 3] + y1 * N[x * 3 + 1] + z1 * N[x * 3 + 2]) / (Math.hypot(x1, y1, z1) * Math.hypot(N[x * 3], N[x * 3 + 1], N[x * 3 + 2]) || 1);
      if (dn < o.nrm || (dn < 0.999 && Math.acos(dn) * width(pa, pb, pc) > o.tilt)) return -1;
      cost += (1 - dn) / (1 - o.nrm) * 0.3;
      let dc = 0; for (let k = 0; k < 4; k++) dc = Math.max(dc, Math.abs(m.C[a * 4 + k] * u + m.C[b * 4 + k] * bv + m.C[c * 4 + k] * bw - m.C[x * 4 + k]));
      if (dc > o.col || (o.tint && dc * width(pa, pb, pc) > o.tint)) return -1;
      cost += dc / o.col * 0.2;
      if (m.E && Math.abs(m.E[a] * u + m.E[b] * bv + m.E[c] * bw - m.E[x]) > 0.06) return -1;
    }
    if (m.B) {
      const q = new Map(), J = m.B[0], W = m.B[1], put = (i, f) => { for (let k = i * 4; k < i * 4 + 4; k++) if (W[k]) q.set(J[k], (q.get(J[k]) || 0) + W[k] / 255 * f); };
      let d = 0; put(a, u); put(b, bv); put(c, bw); put(x, -1); for (const w of q.values()) d += Math.abs(w) / 2;
      if (d > o.bend) return -1;
      cost += d / o.bend * 0.3;
    }
    return cost;
  }

  const has = (t, c) => T[t * 3] === c || T[t * 3 + 1] === c || T[t * 3 + 2] === c;

  /** Draw point u into point v. Returns the cost or -1 if that must not be; nothing changes unless `go` is set. */
  function draw(u, v, go) {
    const fan = at[u], open = rim.get(u), stay = [], pairs = []; let gone = 0, cost = 0, end = -1;
    if (open) {
      if (open.size !== 2 || !open.has(v)) return -1;
      for (const p of open) if (p !== v) end = p;
      const more = [...rim.get(v)].filter(p => p !== u), list = (skipped.get(u) || []).concat([u], skipped.get(v) || []);
      for (const p of list) { let d = toEdge(p, end, v); for (const q of more) d = Math.min(d, toEdge(p, v, q)); if (d > o.rim) return -1; cost = Math.max(cost, d / o.rim); }
    }
    for (const t of fan) {
      const a = T[t * 3], b = T[t * 3 + 1], c = T[t * 3 + 2], k = pt[a] === v ? a : (pt[b] === v ? b : (pt[c] === v ? c : -1));
      if (k < 0) { stay.push(t); continue; }
      gone++; pairs.push(pt[a] === u ? a : (pt[b] === u ? b : c), k);
    }
    if (!stay.length && at[v].length === gone) return -1;                       // the last of its piece
    // two sheets must not fall together
    const ring = new Set(); let both = 0;
    for (const t of fan) for (let k = 0; k < 3; k++) ring.add(pt[T[t * 3 + k]]);
    ring.delete(u); ring.delete(v);
    for (const t of at[v]) for (let k = 0; k < 3; k++) if (ring.delete(pt[T[t * 3 + k]])) both++;
    if (both !== gone) return -1;
    for (const t of stay) {
      const a = pt[T[t * 3]], b = pt[T[t * 3 + 1]], c = pt[T[t * 3 + 2]];
      face(was, a, b, c); face(now, a === u ? v : a, b === u ? v : b, c === u ? v : c);
      if (now[3] < 1e-10 || was[0] * now[0] + was[1] * now[1] + was[2] * now[2] < o.turn) return -1;
    }
    const way = Math.hypot(X[u] - X[v], Y[u] - Y[v], Z[u] - Z[v]), around = at[v].filter(t => !fan.includes(t)), all = [], corners = new Set(), plan = [];
    for (const t of around) all.push(T[t * 3], T[t * 3 + 1], T[t * 3 + 2]);
    for (const t of fan) for (let k = 0; k < 3; k++) if (pt[T[t * 3 + k]] === u) corners.add(T[t * 3 + k]);
    /** Does the surface hold if corner w goes to k, a corner at v? */
    const hold = function (w, k, mine, mean) {
      const L = [];
      for (const t of mine) for (let j = 0; j < 3; j++) L.push(T[t * 3 + j] === w ? k : T[t * 3 + j]);
      for (const t of around) if (has(t, k)) L.push(T[t * 3], T[t * 3 + 1], T[t * 3 + 2]);
      const list = L.length ? L : all; let c, worst = 0;
      if (!list.length) return -1;
      for (const x of mean) { c = fit(x, list); if (c < 0) return -1; if (c > worst) worst = c; }
      for (const x of held[k] || []) { c = fit(x, list); if (c < 0) return -1; if (c > worst) worst = c; }
      return worst;
    };
    for (const w of corners) {
      const mine = stay.filter(t => has(t, w)), mean = (held[w] || []).concat(w < nv ? [w] : []); let k = -2, c = -1;
      for (let i = 0; i < pairs.length && c < 0; i += 2) if (pairs[i] === w) { k = pairs[i + 1]; c = hold(w, k, mine, mean); }
      if (c < 0 && mine.length && (o.plain || way <= o.slide)) {
        src.push(src[w]); pt.push(v); held.push(null);
        k = -1; c = hold(w, src.length - 1, mine, mean);
        src.pop(); pt.pop(); held.pop();
      }
      if (c < 0) return -1;
      if (c > cost) cost = c;
      plan.push([w, k, mean]);
    }
    if (lost[u] || lost[v]) {
      const L = all.slice(); for (const t of stay) for (let j = t * 3; j < t * 3 + 3; j++) L.push(pt[T[j]] === u ? pairs[1] : T[j]);
      for (const x of (lost[u] || []).concat(lost[v] || [])) { const c = fit(x, L, true); if (c < 0) return -1; if (c > cost) cost = c; }
    }
    if (!go) return cost;
    for (const [w, k, mean] of plan) {
      let c = k;
      if (k === -1) { c = src.length; src.push(src[w]); pt.push(v); held.push(null); into.push(-1); here[v].push(c); }
      into[w] = c; held[c] = (held[c] || []).concat(mean); held[w] = null;
      for (const t of stay) for (let j = t * 3; j < t * 3 + 3; j++) if (T[j] === w) T[j] = c;
    }
    for (const t of fan) if (!stay.includes(t)) { dead[t] = 1; for (let k = 0; k < 3; k++) { const p = pt[T[t * 3 + k]]; if (p !== u) at[p] = at[p].filter(x => x !== t); } }
    for (const t of stay) at[v].push(t);
    for (const c of here[u]) if (into[c] < 0) into[c] = into[plan[0][0]];
    at[u] = []; here[u] = [];
    const gonePts = (lost[u] || []).concat(lost[v] || []);
    for (const c of here[v]) if (held[c] && !at[v].some(t => has(t, c))) { gonePts.push(...held[c]); held[c] = null; }
    lost[u] = null; lost[v] = gonePts.length ? gonePts : null;
    if (open) {
      const s = rim.get(v), e = rim.get(end);
      skipped.set(v, (skipped.get(u) || []).concat([u], skipped.get(v) || []));
      s.delete(u); e.delete(u); if (end !== v) { s.add(end); e.add(v); } rim.delete(u);
    }
    return cost;
  }

  /* a heap with the best way out of every point; points near a change are looked at again when their turn comes */
  const goal = new Int32Array(np), stamp = new Int32Array(np), stale = new Uint8Array(np), heap = [], idle = new Set();
  function push(e) { let i = heap.length; heap.push(e); while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= e[0]) break; heap[i] = heap[p]; heap[p] = e; i = p; } }
  function pop() {
    const r = heap[0], l = heap.pop();
    if (heap.length) { let i = 0; heap[0] = l; for (;;) { let c = i * 2 + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (l[0] <= heap[c][0]) break; heap[i] = heap[c]; heap[c] = l; i = c; } }
    return r;
  }
  function rate(u) {
    const seen = new Set([u]); let best = 1e9;
    stamp[u]++; stale[u] = 0;
    for (const t of at[u]) for (let k = 0; k < 3; k++) {
      const v = pt[T[t * 3 + k]]; if (seen.has(v)) continue; seen.add(v);
      let c = draw(u, v, false); if (c < 0) continue;
      c += Math.hypot(X[u] - X[v], Y[u] - Y[v], Z[u] - Z[v]) * 0.1; if (c < best) { best = c; goal[u] = v; }
    }
    if (best < 1e9) push([best, u, stamp[u]]);
  }
  for (let u = 0; u < np; u++) rate(u);
  for (;;) {
    while (heap.length) {
      const [, u, s] = pop(), v = goal[u];
      if (s !== stamp[u]) continue;
      if (stale[u] || draw(u, v, true) < 0) { rate(u); continue; }
      for (const t of at[v]) for (let k = 0; k < 3; k++) { const q = pt[T[t * 3 + k]]; stale[q] = 1; idle.add(q); }
    }
    const L = [...idle].filter(p => stale[p] && at[p].length); idle.clear();    // those that had no way out before get another chance
    if (!L.length) break;
    L.forEach(rate);
  }

  const c2 = [], p2 = [], made = new Map(), to = new Uint16Array(nv); let left = 0;
  for (let i = 0; i < nv; i++) {
    let c = i; while (into[c] >= 0) c = into[c];
    if (c >= nv) {                                   // a corner in a new spot; several of a kind are one
      const p = first[pt[c]], k = src[c] * 65536 + p;
      if (!made.has(k)) { made.set(k, src[c] === p ? p : nv + c2.length); if (src[c] !== p) { c2.push(src[c]); p2.push(p); } }
      c = made.get(k);
    }
    to[i] = c;
  }
  for (let t = 0; t < nt; t++) if (!dead[t]) left++;
  return { to: to, c: Uint16Array.from(c2), p: Uint16Array.from(p2), tris: left, points: np };
}

/** Leave out every other card of a coarse version of leaves: their corners all go to one spot. Neighbours on the tree are neighbours in the count. */
function thin(m, r) {
  const nv = m.nv, up = Array.from({ length: nv }, (_, i) => i), at = i => (i < nv ? i : r.p[i - nv]), find = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, cards = new Map();
  for (let i = 0; i < m.ib.length; i += 3) { up[find(m.ib[i])] = find(m.ib[i + 1]); up[find(m.ib[i + 1])] = find(m.ib[i + 2]); }
  for (let i = 0; i < nv; i++) { const k = find(i), c = cards.get(k) || [k, 0, 0, 0, 0]; for (let a = 0; a < 3; a++) c[1 + a] += m.P[i * 3 + a]; c[4]++; cards.set(k, c); }
  // order along a curve that fills space
  const list = [...cards.values()].map(c => {
    let s = 0; const q = [1, 2, 3].map(a => Math.max(0, Math.min(1023, Math.floor((c[a] / c[4] + 128) * 4))));
    for (let b = 9; b >= 0; b--) for (let a = 0; a < 3; a++) s = s * 2 + ((q[a] >> b) & 1);
    return [s, c[0]];
  }).sort((a, b) => a[0] - b[0] || a[1] - b[1]), gone = new Set(list.filter((c, i) => i & 1).map(c => c[1]));
  let left = 0;
  for (let i = 0; i < nv; i++) if (gone.has(find(i))) r.to[i] = find(i);
  for (let i = 0; i < m.ib.length; i += 3) { const a = at(r.to[m.ib[i]]), b = at(r.to[m.ib[i + 1]]), c = at(r.to[m.ib[i + 2]]); if (a !== b && b !== c && c !== a) left++; }
  r.tris = left;
  return r;
}

/** One bit per triangle: it belongs to a separate piece whose box has a diagonal below `size` metres (fittings, balusters, cages of lanterns). */
function small(m, size) {
  const nv = m.nv, up = Array.from({ length: nv }, (_, i) => i), find = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, spot = new Map(), box = new Map(), bits = new Uint16Array(Math.ceil(m.ib.length / 48));
  for (let i = 0; i < nv; i++) { const k = m.Q[i * 3] * 4294967296 + m.Q[i * 3 + 1] * 65536 + m.Q[i * 3 + 2], j = spot.get(k); if (j === undefined) spot.set(k, i); else up[find(i)] = find(j); }
  for (let i = 0; i < m.ib.length; i += 3) { up[find(m.ib[i])] = find(m.ib[i + 1]); up[find(m.ib[i + 1])] = find(m.ib[i + 2]); }
  for (let i = 0; i < nv; i++) { const k = find(i), b = box.get(k) || [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (let a = 0; a < 3; a++) { b[a] = Math.min(b[a], m.P[i * 3 + a]); b[a + 3] = Math.max(b[a + 3], m.P[i * 3 + a]); } box.set(k, b); }
  let n = 0;
  for (let t = 0; t * 3 < m.ib.length; t++) { const b = box.get(find(m.ib[t * 3])); if (Math.hypot(b[3] - b[0], b[4] - b[1], b[5] - b[2]) < size) { bits[t >> 4] |= 1 << (t & 15); n++; } }
  return { bits: bits, n: n };
}

module.exports = { VERSION: VERSION, coarsen: coarsen, thin: thin, small: small };
