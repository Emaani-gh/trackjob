import { useState } from 'react';
import { STATUSES, statusClass } from '../constants';

const SIZE = 200;          // svg size in px
const STROKE = 26;         // ring thickness
const R = (SIZE - STROKE) / 2 - 4;
const C = 2 * Math.PI * R; // circumference
const GAP = 2.5;           // white gap between segments (px along the ring)

// "Pipeline" card: donut chart of applications by status, with a legend.
// Hover a segment or legend row to see its numbers in the centre; click to filter the table.
export default function StatusChart({ apps, active, onSelect }) {
  const [hovered, setHovered] = useState(null);

  const total = apps.length;
  const rows = STATUSES.map((status) => ({
    status,
    count: apps.filter((a) => a.status === status).length,
  }));
  const visible = rows.filter((r) => r.count > 0);
  const share = (n) => (total ? Math.round((n / total) * 100) : 0);
  const toggle = (status) => onSelect(active === status ? '' : status);

  // Work out where each segment starts and how long it is
  let offset = 0;
  const segments = visible.map((r) => {
    const length = (r.count / total) * C;
    const seg = { ...r, length, offset };
    offset += length;
    return seg;
  });

  const focus = hovered || active; // status shown in the centre
  const focusRow = rows.find((r) => r.status === focus);

  const stateClass = (status) => {
    if (focus === status) return ' hot';
    if (focus) return ' dim';
    return '';
  };

  return (
    <section className="card">
      <div className="card-head">
        <div>
          <h2 className="card-title">Pipeline</h2>
          <p className="card-sub">Applications by status</p>
        </div>
        {active && (
          <button type="button" className="link" onClick={() => onSelect('')}>Clear filter</button>
        )}
      </div>

      <div className="donut-wrap">
        <div className="donut">
          <svg viewBox={`0 0 ${SIZE} ${SIZE}`} role="img"
            aria-label={visible.map((r) => `${r.status}: ${r.count}`).join(', ')}>
            <g transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`} className="donut-ring">
              <circle className="donut-track" cx={SIZE / 2} cy={SIZE / 2} r={R} strokeWidth={STROKE} />
              {segments.map((s) => {
                const gap = segments.length > 1 ? GAP : 0;
                return (
                  <circle
                    key={s.status}
                    className={`donut-seg ${statusClass(s.status)}${stateClass(s.status)}`}
                    cx={SIZE / 2}
                    cy={SIZE / 2}
                    r={R}
                    strokeWidth={STROKE}
                    strokeDasharray={`${Math.max(s.length - gap, 0.5)} ${C}`}
                    strokeDashoffset={-s.offset}
                    onMouseEnter={() => setHovered(s.status)}
                    onMouseLeave={() => setHovered(null)}
                    onClick={() => toggle(s.status)}
                  >
                    <title>{`${s.status}: ${s.count} (${share(s.count)}%)`}</title>
                  </circle>
                );
              })}
            </g>
          </svg>

          {/* Centre label */}
          <div className="donut-center" aria-hidden="true">
            {focusRow ? (
              <>
                <span className="donut-value">{focusRow.count}</span>
                <span className="donut-label">{focusRow.status}</span>
                <span className="donut-pct">{share(focusRow.count)}%</span>
              </>
            ) : (
              <>
                <span className="donut-value">{total}</span>
                <span className="donut-label">{total === 1 ? 'application' : 'applications'}</span>
              </>
            )}
          </div>
        </div>

        <ul className="legend">
          {rows.map((r) => (
            <li key={r.status}>
              <button
                type="button"
                className={`legend-row ${statusClass(r.status)}${stateClass(r.status)}${r.count ? '' : ' empty'}`}
                onClick={() => toggle(r.status)}
                onMouseEnter={() => setHovered(r.status)}
                onMouseLeave={() => setHovered(null)}
                aria-pressed={active === r.status}
                aria-label={`${r.status}: ${r.count} applications, ${share(r.count)} percent. Click to filter.`}
              >
                <span className="swatch" aria-hidden="true" />
                <span className="legend-name">{r.status}</span>
                <span className="legend-count">{r.count}</span>
                <span className="legend-pct">{share(r.count)}%</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
