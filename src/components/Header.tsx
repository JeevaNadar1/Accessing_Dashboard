import React, { useState } from 'react';
import type { CategoryKey, Priority, Task } from '../types/dashboard';
import { CATS, computeHeaderStats } from '../utils/dashboardLogic';
import { CalendarInput } from './CalendarInput';
import { GlassSelect } from './GlassSelect';
import { SlidingSeg } from './SlidingSeg';

interface HeaderProps {
  tasks: Task[];
  today: string;
  titleInputRef: React.RefObject<HTMLInputElement | null>;
  onAddTask: (draft: {
    t: string;
    cat: CategoryKey;
    pri: Priority;
    due: string;
    est: number;
  }) => void;
}

const CAT_OPTIONS = CATS.map((c) => ({ value: c.k, label: c.n, dot: c.c }));
const PRI_OPTIONS = [
  { value: 1 as Priority, label: 'P1' },
  { value: 2 as Priority, label: 'P2' },
  { value: 3 as Priority, label: 'P3' },
];
const EST_OPTIONS = [
  { value: '15', label: '15 min' },
  { value: '30', label: '30 min' },
  { value: '45', label: '45 min' },
  { value: '60', label: '1 h' },
  { value: '90', label: '1.5 h' },
  { value: '120', label: '2 h' },
  { value: '240', label: 'Half day' },
];

export function Header({ tasks, today, titleInputRef, onAddTask }: HeaderProps) {
  const [title, setTitle] = useState('');
  const [cat, setCat] = useState<CategoryKey>('general');
  const [pri, setPri] = useState<Priority>(2);
  const [due, setDue] = useState<string>(today);
  const [est, setEst] = useState<string>('30');

  const stats = computeHeaderStats(tasks, today);
  const dateHeading = new Date().toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) return;
    onAddTask({
      t: trimmed,
      cat,
      pri,
      due: due || '',
      est: +est || 30,
    });
    setTitle('');
    titleInputRef.current?.focus();
  };

  return (
    <>
      <header className="wrap hd">
        <div className="cap" id="h-date">
          {dateHeading}
        </div>
        <h1>Today</h1>
        <div className="prog">
          <div className="bar" aria-hidden="true">
            <i id="bar" style={{ transform: `scaleX(${stats.progress})` }} />
          </div>
          <span id="h-sub">{stats.subtitle}</span>
        </div>
      </header>

      <div className="wrap">
        <div className="strip panel" id="kpis">
          {stats.kpis.map((k) => (
            <div key={k.label} className={`m ${k.cls}`}>
              <b>{k.value}</b>
              <span>{k.label}</span>
            </div>
          ))}
        </div>

        <form className="add panel" id="add-form" autoComplete="off" onSubmit={handleSubmit}>
          <div className="r1">
            <input
              ref={titleInputRef}
              id="a-t"
              placeholder="New task"
              aria-label="Task title"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
            <button className="go" type="submit" aria-label="Add task">
              +
            </button>
          </div>
          <div className="r2">
            <GlassSelect
              id="a-cat"
              value={cat}
              onChange={(val) => setCat(val as CategoryKey)}
              options={CAT_OPTIONS}
              ariaLabel="Category"
            />
            <SlidingSeg
              id="a-pri-seg"
              options={PRI_OPTIONS}
              value={pri}
              onChange={(val) => setPri(val)}
              ariaLabel="Priority"
              role="radiogroup"
              itemRole="radio"
            />
            <CalendarInput
              id="a-due"
              value={due}
              onChange={setDue}
              today={today}
              ariaLabel="Due date"
            />
            <GlassSelect
              id="a-est"
              value={est}
              onChange={setEst}
              options={EST_OPTIONS}
              ariaLabel="Estimate"
            />
          </div>
        </form>
      </div>
    </>
  );
}
