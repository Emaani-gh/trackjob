import { COLUMNS } from '../constants';
import { autoCloseDate, canFollowUp, daysSince, formatDate, isOverdue } from '../utils';
import StatusBadge from './StatusBadge';
import IconButton from './IconButton';

// Columns without "mobile: true" get this class and are hidden on phones
const visibility = (column) => (column.mobile ? '' : 'hide-mobile');

function SortHeader({ column, sort, onSort }) {
  const cls = visibility(column);
  if (column.sortable === false) return <th className={cls}>{column.label}</th>;
  const isActive = sort.key === column.key;
  return (
    <th className={`sortable ${cls}`} onClick={() => onSort(column.key)} title={`Sort by ${column.label}`}>
      {column.label}
      {isActive && <span className="arrow">{sort.dir === 'asc' ? '▲' : '▼'}</span>}
    </th>
  );
}

// Follow-up cell: next date + how many follow-ups were sent, or the auto-close date
function FollowUpCell({ app }) {
  const count = app.followUpCount || 0;
  const closeOn = autoCloseDate(app);
  const badge = count > 0 && (
    <span className="fu-count" title={`${count} follow-up${count === 1 ? '' : 's'} sent`}>{count}×</span>
  );
  // Waiting for a reply after the 2nd follow-up and no own date set: show the auto-close date
  if (closeOn && !app.followUp) {
    return (
      <>
        <span className="fu-wait" title="No reply after your follow-ups. Status changes to No response automatically on this date.">
          Auto-close {formatDate(closeOn)}
        </span>
        {badge}
      </>
    );
  }
  return (
    <>
      <span title={closeOn ? `Automatic "No response" on ${formatDate(closeOn)} if there is no reply` : undefined}>
        {formatDate(app.followUp)}
      </span>
      {badge}
    </>
  );
}

// Click/tap a row to open the details panel. Buttons and links inside the row don't.
// archived = true: the table shows the archive (Restore / Delete permanently instead of Edit / Delete)
export default function ApplicationTable({ apps, archived, sort, onSort, onView, onEdit, onDelete, onFollowUp, onRestore, onDeleteForever }) {
  const stop = (e) => e.stopPropagation();

  return (
    <table className="apps-table">
      <thead>
        <tr>
          {COLUMNS.map((c) => (
            <SortHeader key={c.key} column={c} sort={sort} onSort={onSort} />
          ))}
          <th className="hide-mobile" />
          <th className="show-mobile" aria-hidden="true" />
        </tr>
      </thead>
      <tbody>
        {apps.map((a) => {
          const overdue = isOverdue(a);
          const days = daysSince(a.dateApplied);
          return (
            <tr
              key={a.id}
              className={'clickable' + (overdue ? ' overdue' : '')}
              onClick={() => onView(a)}
              onKeyDown={(e) => e.key === 'Enter' && onView(a)}
              tabIndex={0}
              title={overdue ? 'Follow-up is due' : undefined}
            >
              <td className="strong col-company">
                {a.link ? (
                  <>
                    <a className="desktop-only" href={a.link} target="_blank" rel="noopener noreferrer" onClick={stop}>{a.company}</a>
                    <span className="mobile-only">{a.company}</span>
                  </>
                ) : (
                  a.company
                )}
                <span className="mobile-sub">{a.position}</span>
              </td>
              <td className="wrap hide-mobile">{a.position}</td>
              <td className="hide-mobile">{a.location}</td>
              <td><StatusBadge status={a.status} /></td>
              <td className="col-date">{formatDate(a.dateApplied)}</td>
              <td className="num hide-mobile">{days ?? ''}</td>
              <td className="hide-mobile"><FollowUpCell app={a} /></td>
              <td className="hide-mobile">{a.source}</td>
              <td className="notes hide-mobile" title={a.notes || undefined}><span className="notes-text">{a.notes}</span></td>
              <td className="row-actions hide-mobile" onClick={stop}>
                {archived ? (
                  <>
                    <IconButton icon="restore" label="Restore" onClick={() => onRestore(a)} />
                    <IconButton icon="trash" label="Delete permanently" danger onClick={() => onDeleteForever(a)} />
                  </>
                ) : (
                  <>
                    {canFollowUp(a) && (
                      <IconButton icon="send" label={`Mark follow-up #${(a.followUpCount || 0) + 1} as done`} onClick={() => onFollowUp(a)} />
                    )}
                    <IconButton icon="edit" label="Edit" onClick={() => onEdit(a)} />
                    <IconButton icon="trash" label="Delete (moves to archive)" danger onClick={() => onDelete(a)} />
                  </>
                )}
              </td>
              <td className="show-mobile chevron" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m9 18 6-6-6-6" /></svg>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
