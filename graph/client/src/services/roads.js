let cache;
export async function loadNet() {
  if (cache) return cache;
  const [r, shops] = await Promise.all([fetch('/roadnet.json').then((x) => x.json()), fetch('/shops.json').then((x) => x.json())]);
  const adj = r.n.map(() => []);
  r.e.forEach(([a, b, len], i) => {
    adj[a].push([b, len, i, 0]);
    adj[b].push([a, len, i, 1]);
  });
  cache = { n: r.n, e: r.e, adj, shops };
  return cache;
}

const meters = (a, b) => Math.hypot((a[0] - b[0]) * 111320, (a[1] - b[1]) * 111320 * Math.cos((a[0] * Math.PI) / 180));
const nearest = (n, p) => {
  let best = 0;
  let bd = Infinity;
  n.forEach((q, i) => {
    const d = meters(q, p);
    if (d < bd) { bd = d; best = i; }
  });
  return best;
};

function dijkstra(net, s, pen) {
  const { n, adj } = net;
  const dist = new Float64Array(n.length).fill(Infinity);
  const prev = new Int32Array(n.length).fill(-1);
  const pe = new Int32Array(n.length);
  const pr = new Uint8Array(n.length);
  const h = [[0, s]];
  dist[s] = 0;
  const push = (x) => {
    h.push(x);
    let i = h.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (h[p][0] <= h[i][0]) break;
      [h[p], h[i]] = [h[i], h[p]];
      i = p;
    }
  };
  const pop = () => {
    const top = h[0];
    const last = h.pop();
    if (h.length) {
      h[0] = last;
      let i = 0;
      for (;;) {
        const a = 2 * i + 1;
        let c = i;
        if (a < h.length && h[a][0] < h[c][0]) c = a;
        if (a + 1 < h.length && h[a + 1][0] < h[c][0]) c = a + 1;
        if (c === i) break;
        [h[c], h[i]] = [h[i], h[c]];
        i = c;
      }
    }
    return top;
  };
  while (h.length) {
    const [d, u] = pop();
    if (d > dist[u]) continue;
    for (const [v, len, ei, rev] of adj[u]) {
      const nd = d + len * (pen ? pen[ei] : 1);
      if (nd < dist[v]) {
        dist[v] = nd;
        prev[v] = u;
        pe[v] = ei;
        pr[v] = rev;
        push([nd, v]);
      }
    }
  }
  return { dist, prev, pe, pr };
}

function build(net, r, s, t, p0, p1) {
  const { n, e } = net;
  if (!Number.isFinite(r.dist[t])) return null;
  const mid = [];
  const used = [];
  let road = 0;
  for (let v = t; v !== s; v = r.prev[v]) {
    const [, , len, pts] = e[r.pe[v]];
    road += len;
    used.push(r.pe[v]);
    mid.unshift(...(r.pr[v] ? [...pts].reverse() : pts), n[v]);
  }
  return { km: (meters(p0, n[s]) + road + meters(n[t], p1)) / 1000, line: [p0, n[s], ...mid, p1], used };
}

// One Dijkstra run over the real road graph from `from`, then the shortest road route to every shop.
export function routesFrom(net, from, shops) {
  const p0 = [from.lat, from.lon];
  const s = nearest(net.n, p0);
  const r = dijkstra(net, s, null);
  return shops.map((sh) => {
    const p1 = [sh.lat, sh.lon];
    const route = build(net, r, s, nearest(net.n, p1), p0, p1);
    return route ? { ...sh, km: route.km, line: route.line } : { ...sh, km: null, line: null };
  });
}

// Up to `k` different road routes to one shop, shortest first. Roads already used are penalised on each pass.
export function alternatives(net, from, shop, k = 3) {
  const p0 = [from.lat, from.lon];
  const p1 = [shop.lat, shop.lon];
  const s = nearest(net.n, p0);
  const t = nearest(net.n, p1);
  const pen = new Float32Array(net.e.length).fill(1);
  const seen = new Set();
  const out = [];
  for (let i = 0; i < k * 3 && out.length < k; i++) {
    const route = build(net, dijkstra(net, s, pen), s, t, p0, p1);
    if (!route) break;
    const key = route.used.join(',');
    if (!seen.has(key)) {
      seen.add(key);
      out.push({ km: route.km, line: route.line });
    }
    route.used.forEach((ei) => { pen[ei] *= 3; });
  }
  return out.sort((a, b) => a.km - b.km);
}
