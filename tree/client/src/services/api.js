const INTERNAL_MESSAGE = 'Something went wrong. Please try again.';

export class ApiError extends Error {
  constructor(status, code, message, row, field) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.row = row;
    this.field = field;
  }
}

export const CLIENT_MESSAGES = Object.freeze({
  NAME_REQUIRED: 'Please enter a character name.',
  PARENT_REQUIRED: 'Please enter a parent character.',
  NO_SELECTION: 'Please search for a character first.',
  UNAUTHORIZED: 'Please log in to make changes.',
  CREDENTIALS_REQUIRED: 'Please enter a username and password.',
  FOUND: 'Character found.',
  NOT_FOUND: 'Character not found.',
  ADDED: 'Character added successfully.',
  UPDATED: 'Character updated successfully.',
  DELETED: 'Character deleted successfully.',
  PATH: 'Path displayed successfully.',
  RELATED: 'Relationship found.',
  GROUP_CREATED: 'Group created successfully.',
  LOGGED_OUT: 'Logged out.',
  PROPOSED: 'Sent for admin approval.',
  APPROVED: 'Character approved and added.',
  REJECTED: 'Suggestion rejected.',
});

export function cleanName(name) {
  return name.trim().replace(/\s+/g, ' ');
}

export async function request(method, path, { body, token, query, signal } = {}) {
  const headers = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;
  const params = query ? `?${new URLSearchParams(query)}` : '';

  let response;
  try {
    response = await fetch(`/api${path}${params}`, { method, headers, body: JSON.stringify(body), signal });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new ApiError(0, 'NETWORK', INTERNAL_MESSAGE);
  }

  if (response.status === 204) return;
  const data = await response.json().catch(() => null);
  if (!response.ok || data === null) {
    const { code = 'INTERNAL', message = INTERNAL_MESSAGE, row, field } = data?.error ?? {};
    throw new ApiError(response.status, code, message, row, field);
  }
  return data;
}

const groupPath = (id) => `/groups/${encodeURIComponent(id)}`;

function nodePath(id, name) {
  // A space keeps dot-only character names from being resolved as URL directories. The API trims it.
  const segment = name === '.' || name === '..' ? `${name} ` : name;
  return `${groupPath(id)}/nodes/${encodeURIComponent(segment)}`;
}

export const listGroups = () => request('GET', '/groups');
export const createGroup = (body, token) => request('POST', '/groups', { body, token });
export const getTree = (id) => request('GET', `${groupPath(id)}/tree`);
export const searchCharacter = (id, name) => request('GET', `${groupPath(id)}/search`, { query: { name } });
export const getPath = (id, name) => request('GET', `${groupPath(id)}/path`, { query: { name } });
export const suggest = (id, q, signal) => request('GET', `${groupPath(id)}/suggest`, { query: { q }, signal });
export const relate = (id, a, b) => request('GET', `${groupPath(id)}/relate`, { query: { a, b } });
export const addCharacter = (id, body, token) => request('POST', `${groupPath(id)}/nodes`, { body, token });
export const updateCharacter = (id, name, body, token) => request('PATCH', nodePath(id, name), { body, token });
export const deleteCharacter = (id, name, token) => request('DELETE', nodePath(id, name), { token });
export const listProposals = (id, token) => request('GET', `${groupPath(id)}/proposals`, { token });
export const approveProposal = (id, proposalId, token) => request('POST', `${groupPath(id)}/proposals/${proposalId}/approve`, { token });
export const rejectProposal = (id, proposalId, token) => request('POST', `${groupPath(id)}/proposals/${proposalId}/reject`, { token });
export const signup = (username, password) => request('POST', '/auth/signup', { body: { username, password } });
export const login = (username, password) => request('POST', '/auth/login', { body: { username, password } });
export const logout = (token) => request('POST', '/auth/logout', { token });
export const me = (token) => request('GET', '/auth/me', { token });
