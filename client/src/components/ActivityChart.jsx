import { useState } from 'react';

const WEEKS = 8;

// Monday of the week that contains date d
function startOfWeek(d) {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
  return x;
}

// German calendar week (KW, ISO 8601)
function calendarWeek(d) {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  t.setUTCDate(t.getUTCDate() + 4 - (t.getUTCDay() || 7));
  const yearStart = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  return Math.ceil(((t - yearStart) / 86_400_000 + 1) / 7);
}

const parseDate = (s) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
};
const short = (d) => `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.`;

// Column chart: how many applications you sent per week, last 8 weeks
export default function ActivityChart({ apps }) {
  const [hovered, setHovered] = useState(null);

  const thisWeek = startOfWeek(new Date());
  const weeks = Array.from({ length: WEEKS }, (_, i) => {
    const start = new Date(thisWeek);
    start.setDate(start.getDate() - (WEEKS - 1 - i) * 7);
    const end = new Date(start);
    end.setDate(end.getDate() + 6);
    return { start, end, kw: calendarWeek(start), count: 0 };
  });
  for (const a of apps) {
    if (!a.dateApplied) continue;
    const ws = startOfWeek(parseDate(a.dateApplied)).getTime();
    const week = weeks.find((w) => w.start.getTime() === ws);
    if (week) week.count++;
  }

  const total = weeks.reduce((sum, w) => sum + w.count, 0);
  const maxCount = Math.max(...weeks.map((w) => w.count));
  const step = Math.max(1, Math.ceil(maxCount / 4));
  // at least 4 on the scale so a single application doesn't fill the whole chart
  const top = Math.max(4, step * Math.ceil(maxCount / step));
  const ticks = [];
  for (let v = 0; v <= top; v += step) ticks.push(v);

  return (
    <section className="card">
      <div className="card-head">
        <div>
          <h2 className="card-title">Activity</h2>
          <p className="card-sub">Applications sent per week</p>
        </div>
        <div className="card-figure">
          <span className="card-figure-value">{total}</span>
          <span className="card-sub">last {WEEKS} weeks</span>
        </div>
      </div>

      <div className="colchart">
        <div className="plot">
          {ticks.map((v) => (
            <div key={v} className={'gridline' + (v === 0 ? ' base' : '')} style={{ bottom: `${(v / top) * 100}%` }}>
              <span>{v}</span>
            </div>
          ))}
          <div className="cols">
            {weeks.map((w, i) => (
              <div
                key={i}
                className={'col' + (hovered === i ? ' hot' : '') + (hovered !== null && hovered !== i ? ' dim' : '')}
                onMouseEnter={() => setHovered(i)}
                onMouseLeave={() => setHovered(null)}
                aria-label={`KW ${w.kw}: ${w.count} applications`}
              >
                {w.count > 0 && (
                  <div className="col-bar" style={{ height: `${(w.count / top) * 100}%`, animationDelay: `${i * 40}ms` }} />
                )}
                {hovered === i && (
                  <div className="col-tip" style={{ bottom: `calc(${(w.count / top) * 100}% + 8px)` }}>
                    <b>KW {w.kw}</b>
                    <span>{short(w.start)}–{short(w.end)}</span>
                    <span>{w.count} {w.count === 1 ? 'application' : 'applications'}</span>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
        <div className="xlabels">
          {weeks.map((w, i) => (
            <span key={i} className={i === WEEKS - 1 ? 'current' : undefined}>
              <span className="lbl-long">{i === WEEKS - 1 ? 'This week' : `KW ${w.kw}`}</span>
              <span className="lbl-short">{i === WEEKS - 1 ? 'Now' : w.kw}</span>
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}
