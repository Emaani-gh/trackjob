import { ACTIVE_STATUSES } from '../constants';
import { today } from '../utils';

const RESPONDED = ['Interview', 'Offer', 'Accepted', 'Rejected'];
const REACHED_INTERVIEW = ['Interview', 'Offer', 'Accepted'];

// Small line icons (24x24)
const ICONS = {
  briefcase: (
    <>
      <rect x="3" y="7" width="18" height="13" rx="2" />
      <path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 13h18" />
    </>
  ),
  reply: <path d="M9 14 4 9l5-5M4 9h10a6 6 0 0 1 6 6v4" />,
  chat: <path d="M21 15a2 2 0 0 1-2 2H8l-5 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />,
  bell: <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.94 1.94 0 0 0 3.4 0" />,
};

function Icon({ name }) {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {ICONS[name]}
    </svg>
  );
}

// Row of key numbers above the charts
export default function StatsCards({ apps }) {
  const sent = apps.filter((a) => a.status !== 'Wishlist');
  const responded = sent.filter((a) => RESPONDED.includes(a.status)).length;
  const interviews = apps.filter((a) => REACHED_INTERVIEW.includes(a.status)).length;
  const now = today();
  const due = apps.filter((a) => a.followUp && a.followUp <= now && ACTIVE_STATUSES.includes(a.status)).length;
  const rate = sent.length ? Math.round((responded / sent.length) * 100) : 0;

  const cards = [
    { icon: 'briefcase', label: 'Applications', value: apps.length, note: `${sent.length} sent · ${apps.length - sent.length} on wishlist` },
    { icon: 'reply', label: 'Response rate', value: `${rate}%`, note: `${responded} of ${sent.length} replied`, meter: rate },
    { icon: 'chat', label: 'Interviews', value: interviews, note: 'reached interview stage or later' },
    { icon: 'bell', label: 'Follow-ups due', value: due, note: due ? 'Needs attention – see orange rows' : 'All caught up', warn: due > 0 },
  ];

  return (
    <div className="kpis">
      {cards.map((c) => (
        <div key={c.label} className={'kpi' + (c.warn ? ' warn' : '')}>
          <div className="kpi-top">
            <span className="kpi-icon"><Icon name={c.icon} /></span>
            <span className="kpi-label">{c.label}</span>
          </div>
          <span className="kpi-value">{c.value}</span>
          {c.meter !== undefined && (
            <span className="kpi-meter" aria-hidden="true"><span style={{ width: `${c.meter}%` }} /></span>
          )}
          <span className="kpi-note">{c.note}</span>
        </div>
      ))}
    </div>
  );
}
