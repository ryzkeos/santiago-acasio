// Small fetch helpers. Same origin in dev (Vite proxies /api), so cookies just work.
async function request(method, path, body) {
  const res = await fetch(`/api${path}`, {
    method,
    credentials: 'same-origin',
    headers: body ? { 'content-type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || 'Request failed'), { status: res.status });
  return data;
}

const get = (path) => request('GET', path);

export const api = {
  comics: (params = {}) => {
    const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v)).toString();
    return get(`/comics${qs ? `?${qs}` : ''}`);
  },
  comic: (id) => get(`/comics/${id}`),
  genres: () => get('/genres'),
  categories: () => get('/categories'),
};

// Accounts: readers and admins share one login. role = 'user' | 'admin'.
export const authApi = {
  login: (username, password, role) => request('POST', '/auth/login', { username, password, role }),
  register: (username, password) => request('POST', '/auth/register', { username, password }),
  logout: () => request('POST', '/auth/logout'),
  me: () => get('/auth/me'),
};

// Admin API. kind = comics | genres | categories | admins.
export const adminApi = {
  me: () => get('/admin/me'),
  list: (kind) => get(`/admin/${kind}`),
  push: (kind, fields) => request('POST', `/admin/${kind}`, fields),
  pop: (kind) => request('DELETE', `/admin/${kind}/top`),
  remove: (kind, id) => request('DELETE', `/admin/${kind}/${id}`),
  update: (kind, id, fields) => request('PUT', `/admin/${kind}/${id}`, fields),
  importComics: (comics) => request('POST', '/admin/import', { comics }),
};
