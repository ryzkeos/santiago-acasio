const GENERIC = 'Something went wrong. Please try again.';

async function request(path, body) {
  let res;
  try {
    res = await fetch(`/api${path}`, {
      method: body === undefined ? 'GET' : 'POST',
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
