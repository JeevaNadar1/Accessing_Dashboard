import React from 'react';
import type { StatusKey, Task, UIState } from '../../types/dashboard';
import { CATS, getFilteredTasks, PRI_C, ST } from '../../utils/dashboardLogic';
import { GlassSelect } from '../GlassSelect';
import { TaskRow } from '../TaskRow';

interface AllViewProps {
  tasks: Task[];
  ui: UIState;
  today: string;
  popId: string | null;
  newId: string | null;
  onUpdateFilter: (patch: Partial<UIState>) => void;
  onResetFilters: () => void;
  onToggle: (id: string) => void;
  onStatusChange: (id: string, status: StatusKey) => void;
  onEdit: (id: string) => void;
}

const CAT_FILTER_OPTIONS = [
  { value: '', label: 'All categories' },
  ...CATS.map((c) => ({ value: c.k, label: c.n, dot: c.c })),
];

const PRI_FILTER_OPTIONS = [
  { value: '', label: 'All priorities' },
  { value: '1', label: 'P1', dot: PRI_C[1] },
  { value: '2', label: 'P2', dot: PRI_C[2] },
  { value: '3', label: 'P3', dot: PRI_C[3] },
];

const STATUS_FILTER_OPTIONS = [
  { value: 'open', label: 'Open' },
  { value: 'all', label: 'All' },
  ...ST.map((s) => ({ value: s.k, label: s.n, dot: s.c })),
];

export function AllView({
  tasks,
  ui,
  today,
  popId,
  newId,
  onUpdateFilter,
  onResetFilters,
  onToggle,
  onStatusChange,
  onEdit,
}: AllViewProps) {
  const arr = getFilteredTasks(tasks, ui);
  const filtered = Boolean(ui.q.trim() || ui.fc || ui.fp || ui.fs !== 'open');

  return (
    <>
      <div className="filters">
        <input
          id="f-q"
          type="search"
          placeholder="Search"
          value={ui.q}
          aria-label="Search"
          onChange={(e) => onUpdateFilter({ q: e.target.value })}
        />
        <GlassSelect
          id="f-c"
          value={ui.fc}
          onChange={(val) => onUpdateFilter({ fc: val })}
          options={CAT_FILTER_OPTIONS}
          ariaLabel="Category"
        />
        <GlassSelect
          id="f-p"
          value={ui.fp}
          onChange={(val) => onUpdateFilter({ fp: val })}
          options={PRI_FILTER_OPTIONS}
          ariaLabel="Priority"
        />
        <GlassSelect
          id="f-s"
          value={ui.fs}
          onChange={(val) => onUpdateFilter({ fs: val })}
          options={STATUS_FILTER_OPTIONS}
          ariaLabel="Status"
        />
      </div>
      <p className="note">
        {arr.length} task{arr.length === 1 ? '' : 's'}
      </p>
      {arr.length ? (
        <ul className="list panel">
          {arr.map((t) => (
            <TaskRow
              key={t.id}
              task={t}
              today={today}
              isPop={t.id === popId}
              isEnter={t.id === newId}
              onToggle={onToggle}
              onStatusChange={onStatusChange}
              onEdit={onEdit}
            />
          ))}
        </ul>
      ) : (
        <div className="empty panel">
          <b>{tasks.length ? 'No matches' : 'No tasks yet'}</b>
          <p>
            {tasks.length
              ? 'Nothing fits these filters.'
              : 'Add one from the bar at the top.'}
          </p>
          {filtered && tasks.length > 0 && (
            <button type="button" className="btn" onClick={onResetFilters}>
              Clear filters
            </button>
          )}
        </div>
      )}
    </>
  );
}
