import React from 'react';
import type { StatusKey, Task } from '../types/dashboard';
import { CAT, formatHours, getDueInfo, ST } from '../utils/dashboardLogic';
import { GlassSelect } from './GlassSelect';

interface TaskRowProps {
  task: Task;
  today: string;
  isPop: boolean;
  isEnter: boolean;
  onToggle: (id: string) => void;
  onStatusChange: (id: string, status: StatusKey) => void;
  onEdit: (id: string) => void;
}

const STATUS_OPTIONS = ST.map((s) => ({
  value: s.k,
  label: s.n,
  dot: s.c,
}));

export function TaskRow({
  task,
  today,
  isPop,
  isEnter,
  onToggle,
  onStatusChange,
  onEdit,
}: TaskRowProps) {
  const c = CAT[task.cat] || CAT.general;
  const d = getDueInfo(task, today);
  const est = formatHours(+task.est || 0);

  return (
    <li
      className={`task${task.st === 'done' ? ' done' : ''}${isPop ? ' pop' : ''}${isEnter ? ' enter' : ''}`}
      data-id={task.id}
    >
      <button
        type="button"
        className="chk"
        aria-label={`${task.st === 'done' ? 'Mark not done' : 'Mark done'}: ${task.t}`}
        onClick={() => onToggle(task.id)}
      />
      <div>
        <div className="tt">{task.t}</div>
        <div className="meta">
          <span className={`pr p${task.pri}`}>P{task.pri}</span>
          <span className="cat" style={{ '--c': c.c } as React.CSSProperties}>
            {c.n}
          </span>
          {task.who && task.st === 'wait' && <span>Waiting on {task.who}</span>}
          <GlassSelect
            value={task.st}
            onChange={(val) => onStatusChange(task.id, val as StatusKey)}
            options={STATUS_OPTIONS}
            ariaLabel={`Status: ${task.t}`}
            className={`pill ${task.st} m-only`}
            isPill
          />
          <span className={`m-only ${d.cls}`}>{d.txt}</span>
          <span className="m-only">{est}</span>
        </div>
      </div>
      <div className={`due ${d.cls}`}>{d.txt}</div>
      <div className="est">{est}</div>
      <div className="ra">
        <GlassSelect
          value={task.st}
          onChange={(val) => onStatusChange(task.id, val as StatusKey)}
          options={STATUS_OPTIONS}
          ariaLabel={`Status: ${task.t}`}
          className={`pill ${task.st}`}
          isPill
        />
        <button
          type="button"
          className="ghost"
          aria-label={`Edit ${task.t}`}
          onClick={() => onEdit(task.id)}
        >
          ⋯
        </button>
      </div>
    </li>
  );
}
