import { COLUMNS, ACTIVE_STATUSES } from '../constants';
import { daysSince, formatDate, today } from '../utils';
import StatusBadge from './StatusBadge';

function SortHeader({ column, sort, onSort }) {
  if (column.sortable === false) return <th>{column.label}</th>;
  const isActive = sort.key === column.key;
  return (
    <th className="sortable" onClick={() => onSort(column.key)} title={`Sort by ${column.label}`}>
      {column.label}
      {isActive && <span className="arrow">{sort.dir === 'asc' ? '▲' : '▼'}</span>}
    </th>
  );
}

export default function ApplicationTable({ apps, sort, onSort, onEdit, onDelete }) {
  const now = today();

  return (
    <table>
      <thead>
        <tr>
          {COLUMNS.map((c) => (
            <SortHeader key={c.key} column={c} sort={sort} onSort={onSort} />
          ))}
          <th />
        </tr>
      </thead>
      <tbody>
        {apps.map((a) => {
          const overdue = a.followUp && a.followUp <= now && ACTIVE_STATUSES.includes(a.status);
          const days = daysSince(a.dateApplied);
          return (
            <tr key={a.id} className={overdue ? 'overdue' : undefined} title={overdue ? 'Follow-up is due' : undefined}>
              <td className="strong">
                {a.link ? (
                  <a href={a.link} target="_blank" rel="noopener noreferrer">{a.company}</a>
                ) : (
                  a.company
                )}
              </td>
              <td>{a.position}</td>
              <td>{a.location}</td>
              <td><StatusBadge status={a.status} /></td>
              <td>{formatDate(a.dateApplied)}</td>
              <td className="num">{days ?? ''}</td>
              <td>{formatDate(a.followUp)}</td>
              <td>{a.source}</td>
              <td className="notes" title={a.notes || undefined}>{a.notes}</td>
              <td className="row-actions">
                <button type="button" className="link" onClick={() => onEdit(a)}>Edit</button>
                <button type="button" className="link danger" onClick={() => onDelete(a)}>Delete</button>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
