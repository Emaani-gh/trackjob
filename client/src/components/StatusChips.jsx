import { STATUSES } from '../constants';

// Row of buttons showing how many applications are in each status.
// Clicking one filters the table.
export default function StatusChips({ apps, active, onSelect }) {
  const counts = {};
  for (const a of apps) counts[a.status] = (counts[a.status] || 0) + 1;

  return (
    <div className="chips">
      <button type="button" className={'chip' + (active === '' ? ' active' : '')} onClick={() => onSelect('')}>
        All <b>{apps.length}</b>
      </button>
      {STATUSES.filter((s) => counts[s]).map((s) => (
        <button
          key={s}
          type="button"
          className={'chip' + (active === s ? ' active' : '')}
          onClick={() => onSelect(active === s ? '' : s)}
        >
          {s} <b>{counts[s]}</b>
        </button>
      ))}
    </div>
  );
}
