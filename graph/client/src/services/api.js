const GENERIC = 'Something went wrong. Please try again.';

let onUnauthenticated = () => {};
/** Called when any data request comes back 401, so the app can return to the sign-in page. */
export const setUnauthenticatedHandler = (fn) => {
  onUnauthenticated = fn;
};

async function request(path, body, method) {
  let res;
  try {
    res = await fetch(`/api${path}`, {
      method: method ?? (body === undefined ? 'GET' : 'POST'),
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw { code: 'NETWORK', message: GENERIC };
  }
  let data = null;
  try {
    data = await res.json();
  } catch {
    // Non-JSON body: handled below.
  }
  if (!res.ok) {
    if (res.status === 401 && data?.error?.code === 'UNAUTHENTICATED' && !path.startsWith('/auth/')) onUnauthenticated();
    throw { code: data?.error?.code ?? 'INTERNAL_ERROR', message: data?.error?.message ?? GENERIC };
  }
  if (data === null) throw { code: 'NETWORK', message: GENERIC };
  return data;
}

export const getGraph = async () => (await request('/graph')).graph;
export const getSellers = async () => (await request('/sellers')).sellers;
export const createSeller = (body) => request('/sellers', body);
export const createBuyer = (body) => request('/buyers', body);
export const search = (body) => request('/search', body);
export const saveResult = ({ buyerId, sellerId }) => request('/results', { buyerId, sellerId });

export const getShops = async () => (await request('/shops')).shops;
export const createShop = async (body) => (await request('/shops', body)).shop;
export const updateShop = async (id, body) => (await request(`/shops/${id}`, body, 'PATCH')).shop;
export const deleteShop = (id) => request(`/shops/${id}`, undefined, 'DELETE');
export const setComics = async (id, comics) => (await request(`/shops/${id}/comics`, { comics }, 'PUT')).shop;
export const getNavs = async () => (await request('/navigations')).navigations.map((n) => ({ id: n.shopId, name: n.name, km: n.km }));
export const saveNav = (body) => request('/navigations', body);
export const me = async () => (await request('/auth/me')).user;
export const signup = async (body) => (await request('/auth/signup', body)).user;
export const login = async (body) => (await request('/auth/login', body)).user;
export const logout = () => request('/auth/logout', {});
