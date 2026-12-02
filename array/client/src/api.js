// fetch wrapper that adds the token. Spec: specs/M4-authentication.md

export async function api(path, { method = 'GET', body } = {}) {
  const token = localStorage.getItem('token');
  const res = await fetch(`/api${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body),
  });
  const data = res.status === 204 ? null : await res.json();
  // A failed login is also a 401, but the Login page must keep showing its error line, so skip it here.
  const isLogin = path === '/auth/login';
  if (!isLogin && (res.status === 401 || (res.status === 403 && data?.error === 'This account is deactivated.'))) {
    localStorage.clear();
    window.location.href = '/login';
  }
  if (!res.ok) throw new Error(data?.error || 'Request failed');
  return data;
}

// The logged-in user saved by Login.jsx, or null.
export function getUser() {
  try {
    return localStorage.getItem('token') ? JSON.parse(localStorage.getItem('user')) : null;
  } catch {
    return null;
  }
}

// Each role's home page.
export function homeFor(role) {
  return role === 'ADMIN' ? '/admin/staff' : '/dashboard';
}
