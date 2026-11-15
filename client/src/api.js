// Called when the server says "not logged in" (e.g. the session expired)
let onUnauthorized = () => {};
export function setUnauthorizedHandler(fn) {
  onUnauthorized = fn;
}

// Small helper for talking to the Express API
async function request(method, url, body) {
  const res = await fetch(url, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  if (res.status === 401 && !url.startsWith('/api/auth/')) {
    onUnauthorized();
    throw new Error('Your session has ended. Please log in again.');
  }
  if (!res.ok) {
    let message = `${res.status} ${res.statusText}`;
    try {
      message = (await res.json()).error || message;
    } catch {
      /* response was not JSON */
    }
    throw new Error(message);
  }
  return res.status === 204 ? null : res.json();
}

export const api = {
  list: () => request('GET', '/api/applications'),
  create: (data) => request('POST', '/api/applications', data),
  update: (id, data) => request('PUT', `/api/applications/${id}`, data),
  remove: (id) => request('DELETE', `/api/applications/${id}`), // permanent - only for archived
  followUp: (id) => request('POST', `/api/applications/${id}/follow-up`),
  archive: (id) => request('POST', `/api/applications/${id}/archive`),
  restore: (id) => request('POST', `/api/applications/${id}/restore`),
};

export const authApi = {
  config: () => request('GET', '/api/auth/config'),
  me: () => request('GET', '/api/auth/me'),
  login: (username, password, remember) => request('POST', '/api/auth/login', { username, password, remember }),
  register: (username, password) => request('POST', '/api/auth/register', { username, password }),
  logout: () => request('POST', '/api/auth/logout'),
  changePassword: (currentPassword, newPassword) =>
    request('POST', '/api/auth/change-password', { currentPassword, newPassword }),
};
