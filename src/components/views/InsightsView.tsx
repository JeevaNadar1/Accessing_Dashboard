import React from 'react';
import type { DashboardState } from '../../types/dashboard';
import { formatDate, formatHours, getInsightsData } from '../../utils/dashboardLogic';
import { CountUpNumber } from '../CountUpNumber';

interface InsightsViewProps {
  state: DashboardState;
  today: string;
}

const PRI_COLORS = ['#EA4335', '#FBBC04', '#4285F4'];

export function InsightsView({ state, today }: InsightsViewProps) {
  const { byCat, maxCat, days, comp, maxComp, pr, prTotal, openCount, week7, onTimePct, focusSum } =
    getInsightsData(state, today);

  const asOf = new Date().toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });

  return (
    <>
      <p className="note">As of {asOf}</p>
      <div className="ins">
        <div className="c2 panel">
          <h3>Completed, last 7 days</h3>
          <div className="big g">
            <CountUpNumber value={week7} />
          </div>
          <p className="note" style={{ margin: '8px 0 16px' }}>
            tasks closed{onTimePct !== null ? ` · ${onTimePct}% on or before the due date` : ''}
          </p>
          <div className="cols">
            {comp.map((v, i) => (
              <div key={days[i]} className={i === 6 ? 'tdy' : ''}>
                <span>{v || ''}</span>
                <i style={{ height: `${(v / maxComp) * 100}%` }} />
              </div>
            ))}
          </div>
          <div className="lb">
            {days.map((d) => (
              <span key={d}>{formatDate(d, { weekday: 'narrow' })}</span>
            ))}
          </div>
        </div>

        <div className="c2 panel">
          <h3>Open by priority</h3>
          <div className="big">
            <CountUpNumber value={openCount} />
          </div>
          <p className="note" style={{ margin: '8px 0 16px' }}>
            open tasks
          </p>
          <div className="stackbar">
            {pr.map((v, i) => (
              <i
                key={i}
                style={{ width: `${(v / prTotal) * 100}%`, background: PRI_COLORS[i] }}
              />
            ))}
          </div>
          <div className="legend">
            {pr.map((v, i) => (
              <span key={i} className="cat" style={{ '--c': PRI_COLORS[i] } as React.CSSProperties}>
                P{i + 1} · {v}
              </span>
            ))}
          </div>
          <h3 style={{ marginTop: 24 }}>Focus time, last 7 days</h3>
          <div className="big" style={{ fontSize: 31 }}>
            {formatHours(focusSum)}
          </div>
        </div>

        <div className="c2 panel" style={{ gridColumn: '1 / -1' }}>
          <h3>Open work by category</h3>
          <div className="bars">
            {byCat.map((c) => (
              <div key={c.k} className="r">
                <span>{c.n}</span>
                <div className="t">
                  <i
                    style={
                      { width: `${(c.v / maxCat) * 100}%`, '--c': c.c } as React.CSSProperties
                    }
                  />
                </div>
                <b>{c.v}</b>
              </div>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
