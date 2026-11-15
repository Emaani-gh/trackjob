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
import Toast from './components/Toast';
import UserMenu from './components/UserMenu';
import ChangePasswordDialog from './components/ChangePasswordDialog';

// Remember the chosen sort order between visits
function loadSort() {
  try {
    return JSON.parse(localStorage.getItem('trackjob-sort')) || { key: 'dateApplied', dir: 'desc' };
  } catch {
    return { key: 'dateApplied', dir: 'desc' };
  }
}

export default function App({ user, onLogout }) {
  const [apps, setApps] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [sort, setSort] = useState(loadSort);
  const [editing, setEditing] = useState(undefined); // undefined = form closed, null = new, object = edit
  const [viewingId, setViewingId] = useState(null); // application shown in the details panel
  const [view, setView] = useState('active'); // 'active' = applications, 'archive' = deleted ones
  const [toast, setToast] = useState(null);   // { id, message, undo? }
  const [changingPassword, setChangingPassword] = useState(false);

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

  // Active applications vs. the archive (archived = "deleted", can be restored)
  const activeApps = useMemo(() => apps.filter((a) => !a.archivedAt), [apps]);
  const archivedApps = useMemo(() => apps.filter((a) => a.archivedAt), [apps]);
  const listForView = view === 'archive' ? archivedApps : activeApps;

  // Re-calculated only when the list, search, filter or sort change
  const visible = useMemo(
    () => sortApps(filterApps(listForView, search, statusFilter), sort),
    [listForView, search, statusFilter, sort]
  );

  const replaceApp = (updated) => setApps((list) => list.map((a) => (a.id === updated.id ? updated : a)));
  const closeViewing = (app) => setViewingId((id) => (id === app.id ? null : id));
  const showToast = (message, undo) => setToast({ id: Date.now(), message, undo });
  const closeToast = useCallback(() => setToast(null), []);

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
      setView('active');
    }
    setEditing(undefined);
  }

  // "Delete" = move to the archive. Can be undone or restored later.
  async function handleDelete(app) {
    try {
      replaceApp(await api.archive(app.id));
      closeViewing(app);
      showToast(`${app.company} moved to the archive`, async () => replaceApp(await api.restore(app.id)));
    } catch (err) {
      window.alert('Could not delete: ' + err.message);
    }
  }

  async function handleRestore(app) {
    try {
      replaceApp(await api.restore(app.id));
      closeViewing(app);
      showToast(`${app.company} restored`);
    } catch (err) {
      window.alert('Could not restore: ' + err.message);
    }
  }

  // Permanent delete - only from the archive, cannot be undone
  async function handleDeleteForever(app) {
    if (!window.confirm(`Permanently delete the application at ${app.company} (${app.position})?\n\nThis cannot be undone.`)) return;
    try {
      await api.remove(app.id);
      setApps((list) => list.filter((a) => a.id !== app.id));
      closeViewing(app);
      showToast(`${app.company} deleted permanently`);
    } catch (err) {
      window.alert('Could not delete: ' + err.message);
    }
  }

  // "I sent a follow-up" - the server counts it, adds a note and sets the next reminder
  async function handleFollowUp(app) {
    try {
      replaceApp(await api.followUp(app.id));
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
      <header className="app-header">
        <div>
          <h1>Job Application Tracker</h1>
          <p className="subtitle">Track, sort and follow up on every application.</p>
        </div>
        <UserMenu user={user} onChangePassword={() => setChangingPassword(true)} onLogout={onLogout} />
      </header>

      <main>
        {!loading && !loadError && activeApps.length > 0 && (
          <section className="dashboard" aria-label="Overview">
            <Reminders apps={activeApps} onFollowUp={handleFollowUp} />
            <StatsCards apps={activeApps} />
            <div className="dash-cards">
              <StatusChart
                apps={activeApps}
                active={statusFilter}
                onSelect={(s) => { setStatusFilter(s); setView('active'); }}
              />
              <ActivityChart apps={activeApps} />
            </div>
          </section>
        )}

        <div className="view-tabs" role="tablist" aria-label="Show">
          <button
            type="button" role="tab" aria-selected={view === 'active'}
            className={'view-tab' + (view === 'active' ? ' active' : '')}
            onClick={() => setView('active')}
          >
            Applications <span className="tab-count">{activeApps.length}</span>
          </button>
          <button
            type="button" role="tab" aria-selected={view === 'archive'}
            className={'view-tab' + (view === 'archive' ? ' active' : '')}
            onClick={() => setView('archive')}
          >
            Archive <span className="tab-count">{archivedApps.length}</span>
          </button>
        </div>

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
            <ApplicationTable
              apps={visible}
              archived={view === 'archive'}
              sort={sort}
              onSort={handleSort}
              onView={(a) => setViewingId(a.id)}
              onEdit={setEditing}
              onDelete={handleDelete}
              onFollowUp={handleFollowUp}
              onRestore={handleRestore}
              onDeleteForever={handleDeleteForever}
            />
          ) : (
            <p className="empty">
              {view === 'archive'
                ? archivedApps.length
                  ? 'No archived applications match your filter.'
                  : 'The archive is empty. Deleted applications appear here and can be restored.'
                : activeApps.length
                  ? 'No applications match your filter.'
                  : 'No applications yet. Click “+ Add application” to start.'}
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
          onRestore={handleRestore}
          onDeleteForever={handleDeleteForever}
        />
      )}

      {editing !== undefined && <ApplicationForm initial={editing} onSave={handleSave} onCancel={closeForm} />}

      {changingPassword && (
        <ChangePasswordDialog
          onCancel={() => setChangingPassword(false)}
          onDone={() => { setChangingPassword(false); showToast('Password changed'); }}
        />
      )}

      <Toast toast={toast} onClose={closeToast} />
    </>
  );
}
