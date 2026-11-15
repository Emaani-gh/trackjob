import { useEffect } from 'react';
import { RULES } from '../constants';
import { autoCloseDate, canFollowUp, daysSince, formatDate, isOverdue } from '../utils';
import StatusBadge from './StatusBadge';
import IconButton from './IconButton';

// Full details of one application. A centred dialog on desktop,
// a panel that slides up from the bottom on phones.
export default function ApplicationDetails({ app, onClose, onEdit, onDelete, onFollowUp, onRestore, onDeleteForever }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const count = app.followUpCount || 0;
  const closeOn = autoCloseDate(app);
  const overdue = isOverdue(app);
  const days = daysSince(app.dateApplied);

  let followUp = '';
  if (closeOn) {
    followUp = `${count}/${RULES.maxFollowUps} sent · “No response” on ${formatDate(closeOn)} if no reply`;
  } else if (app.followUp) {
    followUp = formatDate(app.followUp) + (overdue ? ' · due now' : '');
    if (count) followUp += ` · ${count}/${RULES.maxFollowUps} sent`;
  } else if (count) {
    followUp = `${count}/${RULES.maxFollowUps} sent`;
  }

  const fields = [
    ['Location', app.location],
    ['Applied', app.dateApplied ? `${formatDate(app.dateApplied)} · ${days} ${days === 1 ? 'day' : 'days'} ago` : ''],
    ['Follow-up', followUp],
    ['Source', app.source],
    ['Salary', app.salary],
    ['Contact', app.contact],
  ];

  return (
    <div className="overlay sheet-overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal sheet" role="dialog" aria-modal="true" aria-labelledby="details-title">
        <div className="sheet-handle" aria-hidden="true" />

        <div className="details-head">
          <div>
            <h2 id="details-title">{app.company}</h2>
            <p className="details-position">{app.position}</p>
          </div>
          <IconButton icon="close" label="Close" onClick={onClose} />
        </div>

        <div className="details-status">
          <StatusBadge status={app.status} />
          {overdue && <span className="reminder-tag">Follow-up due</span>}
          {app.archivedAt && <span className="archived-tag">Archived {formatDate(app.archivedAt)}</span>}
        </div>

        <dl className="details-grid">
          {fields.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value || <span className="empty-value">—</span>}</dd>
            </div>
          ))}
        </dl>

        {app.link && (
          <a className="details-link" href={app.link} target="_blank" rel="noopener noreferrer">
            Open job posting ↗
          </a>
        )}

        <div className="details-notes">
          <h3>Notes</h3>
          <p>{app.notes || <span className="empty-value">No notes yet.</span>}</p>
        </div>

        {app.archivedAt ? (
          <div className="details-actions">
            <button type="button" className="secondary danger-text" onClick={() => onDeleteForever(app)}>Delete permanently</button>
            <span className="spacer" />
            <button type="button" onClick={() => onRestore(app)}>Restore</button>
          </div>
        ) : (
          <div className="details-actions">
            <button type="button" className="secondary danger-text" onClick={() => onDelete(app)} title="Moves the application to the archive">Delete</button>
            <span className="spacer" />
            {canFollowUp(app) && (
              <button type="button" className="secondary" onClick={() => onFollowUp(app)}>
                Mark follow-up #{count + 1} as done
              </button>
            )}
            <button type="button" onClick={() => onEdit(app)}>Edit</button>
          </div>
        )}
      </div>
    </div>
  );
}
