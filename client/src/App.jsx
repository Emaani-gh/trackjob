import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from './api';
import { STATUSES } from './constants';
import { exportCsv, filterApps, sortApps } from './utils';
import ApplicationTable from './components/ApplicationTable';
import ApplicationForm from './components/ApplicationForm';
import StatusChart from './components/StatusChart';
import StatsCards from './components/StatsCards';
import ActivityChart from './components/ActivityChart';
import Reminders from './components/Reminders';
import ApplicationDetails from './components/ApplicationDetails';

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
  const [viewingId, setViewingId] = useState(null); // application shown in the details panel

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
      setViewingId((id) => (id === app.id ? null : id));
    } catch (err) {
      window.alert('Could not delete: ' + err.message);
    }
  }

  // "I sent a follow-up" - the server counts it, adds a note and sets the next reminder
  async function handleFollowUp(app) {
    try {
      const updated = await api.followUp(app.id);
      setApps((list) => list.map((a) => (a.id === updated.id ? updated : a)));
    } catch (err) {
      window.alert('Could not save follow-up: ' + err.message);
    }
  }

  const closeForm = useCallback(() => setEditing(undefined), []);
  const closeDetails = useCallback(() => setViewingId(null), []);
  const viewing = apps.find((a) => a.id === viewingId); // always the latest version

  function editFromDetails(app) {
    setViewingId(null);
    setEditing(app);
  }

  return (
    <>
      <header>
        <h1>Job Application Tracker</h1>
        <p className="subtitle">Track, sort and follow up on every application.</p>
      </header>

      <main>
        {!loading && !loadError && apps.length > 0 && (
          <section className="dashboard" aria-label="Overview">
            <Reminders apps={apps} onFollowUp={handleFollowUp} />
            <StatsCards apps={apps} />
            <div className="dash-cards">
              <StatusChart apps={apps} active={statusFilter} onSelect={setStatusFilter} />
              <ActivityChart apps={apps} />
            </div>
          </section>
        )}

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
            <ApplicationTable apps={visible} sort={sort} onSort={handleSort} onView={(a) => setViewingId(a.id)} onEdit={setEditing} onDelete={handleDelete} onFollowUp={handleFollowUp} />
          ) : (
            <p className="empty">
              {apps.length ? 'No applications match your filter.' : 'No applications yet. Click “+ Add application” to start.'}
            </p>
          )}
        </div>
      </main>

      {viewing && (
        <ApplicationDetails
          app={viewing}
          onClose={closeDetails}
          onEdit={editFromDetails}
          onDelete={handleDelete}
          onFollowUp={handleFollowUp}
        />
      )}

      {editing !== undefined && <ApplicationForm initial={editing} onSave={handleSave} onCancel={closeForm} />}
    </>
  );
}
