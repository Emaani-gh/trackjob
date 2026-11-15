// Small helper for talking to the Express API
async function request(method, url, body) {
  const res = await fetch(url, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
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
