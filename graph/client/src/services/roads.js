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

// One Dijkstra run over the real road graph from `from`, then a road polyline to every shop.
export function routesFrom(net, from, shops) {
  const { n, e, adj } = net;
  const p0 = [from.lat, from.lon];
  const s = nearest(n, p0);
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
      if (d + len < dist[v]) {
        dist[v] = d + len;
        prev[v] = u;
        pe[v] = ei;
        pr[v] = rev;
        push([d + len, v]);
      }
    }
  }
  return shops.map((sh) => {
    const p1 = [sh.lat, sh.lon];
    const t = nearest(n, p1);
    if (!Number.isFinite(dist[t])) return { ...sh, km: null, line: null };
    const mid = [];
    for (let v = t; v !== s; v = prev[v]) {
      const pts = e[pe[v]][3];
      mid.unshift(...(pr[v] ? [...pts].reverse() : pts), n[v]);
    }
    return { ...sh, km: (meters(p0, n[s]) + dist[t] + meters(n[t], p1)) / 1000, line: [p0, n[s], ...mid, p1] };
  });
}
