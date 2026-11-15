import { useState } from 'react';
import { RULES } from '../constants';
import { autoCloseDate, daysSince, daysUntil, formatDate, today } from '../utils';

// 1 -> 1st, 2 -> 2nd, 3 -> 3rd, 4 -> 4th, 11 -> 11th, 21 -> 21st ...
function ordinal(n) {
  const teen = n % 100 >= 11 && n % 100 <= 13;
  const suffix = teen ? 'th' : { 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] || 'th';
  return `${n}${suffix}`;
}

// "To do" box: follow-ups that are due, and applications that will soon
// be set to "No response" automatically.
export default function Reminders({ apps, onFollowUp }) {
  const [busyId, setBusyId] = useState(null);
  const now = today();

  const due = apps
    .filter((a) => a.status === 'Applied' && a.followUp && a.followUp <= now)
    .sort((a, b) => a.followUp.localeCompare(b.followUp));

  const closingSoon = apps
    .map((a) => ({ ...a, closeOn: autoCloseDate(a) }))
    .filter((a) => a.closeOn)
    .filter((a) => daysUntil(a.closeOn) <= 7)
    .sort((a, b) => a.closeOn.localeCompare(b.closeOn));

  if (!due.length && !closingSoon.length) return null;

  async function markDone(app) {
    setBusyId(app.id);
    try {
      await onFollowUp(app);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section className="card reminders" aria-label="To do">
      <div className="reminders-head">
        <span className="reminders-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.94 1.94 0 0 0 3.4 0" />
          </svg>
        </span>
        <h2 className="card-title">To do</h2>
        <span className="reminders-count">{due.length + closingSoon.length}</span>
      </div>

      <ul className="reminders-list">
        {due.map((a) => {
          const next = a.followUpCount + 1;
          const overdueBy = daysSince(a.followUp);
          return (
            <li key={a.id}>
              <div className="reminder-text">
                <span className="reminder-title">
                  Send {ordinal(next)} follow-up to <b>{a.company}</b>
                </span>
                <span className="reminder-meta">
                  {a.position} · applied {daysSince(a.dateApplied)} days ago
                  {a.contact ? ` · ${a.contact}` : ''}
                  {overdueBy > 0 ? ` · due ${overdueBy} ${overdueBy === 1 ? 'day' : 'days'} ago` : ' · due today'}
                </span>
              </div>
              <span className="reminder-tag">#{next}</span>
              <button type="button" onClick={() => markDone(a)} disabled={busyId === a.id}>
                {busyId === a.id ? 'Saving…' : 'Mark as done'}
              </button>
            </li>
          );
        })}

        {closingSoon.map((a) => {
          const days = daysUntil(a.closeOn);
          return (
            <li key={a.id} className="info">
              <div className="reminder-text">
                <span className="reminder-title">
                  <b>{a.company}</b> will be set to “No response” {days <= 0 ? 'today' : `on ${formatDate(a.closeOn)}`}
                </span>
                <span className="reminder-meta">
                  {a.position} · {a.followUpCount} follow-ups sent, no reply yet · follow up again or change the status
                </span>
              </div>
              <span className="reminder-tag muted">{days <= 0 ? 'today' : `in ${days} ${days === 1 ? 'day' : 'days'}`}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
