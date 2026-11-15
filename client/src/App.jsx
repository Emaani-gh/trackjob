import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from './api';
import { STATUSES } from './constants';
import { exportCsv, filterApps, sortApps } from './utils';
import StatusChips from './components/StatusChips';
import ApplicationTable from './components/ApplicationTable';
import ApplicationForm from './components/ApplicationForm';

// Remember the chosen sort order between visits
function loadSort() {
  try {
    return JSON.parse(localStorage.getItem('trackjob-sort')) || { key: 'dateApplied', dir: 'desc' };
  } catch {
    return { key: 'dateApplied', dir: 'desc' };
  }
}

export default function App() {
  const [apps, setApps] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [sort, setSort] = useState(loadSort);
  const [editing, setEditing] = useState(undefined); // undefined = form closed, null = new, object = edit

  // Load all applications once when the page opens
  useEffect(() => {
    api.list()
      .then(setApps)
      .catch((err) => setLoadError(err.message))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem('trackjob-sort', JSON.stringify(sort));
    } catch {
      /* storage not available */
    }
  }, [sort]);

  // Re-calculated only when apps, search, filter or sort change
  const visible = useMemo(
    () => sortApps(filterApps(apps, search, statusFilter), sort),
    [apps, search, statusFilter, sort]
  );

  // Click a header: same column -> flip direction, new column -> start fresh
  function handleSort(key) {
    setSort((s) =>
      s.key === key
        ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' }
        : { key, dir: ['dateApplied', 'followUp', 'days'].includes(key) ? 'desc' : 'asc' }
    );
  }

  async function handleSave(data) {
    if (editing?.id) {
      const updated = await api.update(editing.id, data);
      setApps((list) => list.map((a) => (a.id === updated.id ? updated : a)));
    } else {
      const created = await api.create(data);
      setApps((list) => [created, ...list]);
    }
    setEditing(undefined);
  }

  async function handleDelete(app) {
    if (!window.confirm(`Delete the application at ${app.company} (${app.position})?`)) return;
    try {
      await api.remove(app.id);
      setApps((list) => list.filter((a) => a.id !== app.id));
    } catch (err) {
      window.alert('Could not delete: ' + err.message);
    }
  }

  const closeForm = useCallback(() => setEditing(undefined), []);

  return (
    <>
      <header>
        <h1>Job Application Tracker</h1>
        <StatusChips apps={apps} active={statusFilter} onSelect={setStatusFilter} />
      </header>

      <main>
        <div className="toolbar">
          <input
            type="search"
            placeholder="Search company, position, notes…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search"
          />
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} aria-label="Filter by status">
            <option value="">All statuses</option>
            {STATUSES.map((s) => <option key={s}>{s}</option>)}
          </select>
          <span className="spacer" />
          <button type="button" className="secondary" onClick={() => exportCsv(visible)} disabled={!visible.length}>
            Export CSV
          </button>
          <button type="button" onClick={() => setEditing(null)}>+ Add application</button>
        </div>

        <div className="table-wrap">
          {loading ? (
            <p className="empty">Loading…</p>
          ) : loadError ? (
            <p className="empty error">Could not load data: {loadError}. Is the server running?</p>
          ) : visible.length ? (
            <ApplicationTable apps={visible} sort={sort} onSort={handleSort} onEdit={setEditing} onDelete={handleDelete} />
          ) : (
            <p className="empty">
              {apps.length ? 'No applications match your filter.' : 'No applications yet. Click “+ Add application” to start.'}
            </p>
          )}
        </div>
      </main>

      {editing !== undefined && <ApplicationForm initial={editing} onSave={handleSave} onCancel={closeForm} />}
    </>
  );
}
