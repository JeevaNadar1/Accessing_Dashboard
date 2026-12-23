import React, { useEffect, useRef, useState } from 'react';
import type { CategoryKey, Priority, StatusKey, Task } from '../types/dashboard';
import { CATS, PRI_C, ST } from '../utils/dashboardLogic';
import { CalendarInput } from './CalendarInput';
import { GlassSelect } from './GlassSelect';

interface EditModalProps {
  task: Task | null;
  today: string;
  onSave: (id: string, updates: Omit<Task, 'id' | 'doneAt'>) => void;
  onDelete: (id: string) => void;
  onClose: () => void;
}

const CAT_OPTIONS = CATS.map((c) => ({ value: c.k, label: c.n, dot: c.c }));
const PRI_OPTIONS = [
  { value: '1', label: 'P1 urgent', dot: PRI_C[1] },
  { value: '2', label: 'P2 normal', dot: PRI_C[2] },
  { value: '3', label: 'P3 low', dot: PRI_C[3] },
];
const ST_OPTIONS = ST.map((s) => ({ value: s.k, label: s.n, dot: s.c }));

export function EditModal({ task, today, onSave, onDelete, onClose }: EditModalProps) {
  const [renderedTask, setRenderedTask] = useState<Task | null>(task);
  const [closing, setClosing] = useState(false);
  const closeTimerRef = useRef<number | null>(null);
  const titleRef = useRef<HTMLInputElement | null>(null);

  const [t, setT] = useState('');
  const [cat, setCat] = useState<CategoryKey>('general');
  const [pri, setPri] = useState<string>('2');
  const [st, setSt] = useState<StatusKey>('todo');
  const [due, setDue] = useState('');
  const [est, setEst] = useState('');
  const [who, setWho] = useState('');
  const [note, setNote] = useState('');

  useEffect(() => {
    if (task) {
      if (closeTimerRef.current !== null) window.clearTimeout(closeTimerRef.current);
      setClosing(false);
      setRenderedTask(task);
      setT(task.t);
      setCat(task.cat);
      setPri(String(task.pri));
      setSt(task.st);
      setDue(task.due || '');
      setEst(task.est ? String(task.est) : '');
      setWho(task.who || '');
      setNote(task.note || '');
      requestAnimationFrame(() => titleRef.current?.focus());
    } else if (renderedTask) {
      setClosing(true);
      closeTimerRef.current = window.setTimeout(() => {
        setRenderedTask(null);
        setClosing(false);
      }, 200);
    }
  }, [task]);

  useEffect(() => {
    if (!task) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [task, onClose]);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current !== null) window.clearTimeout(closeTimerRef.current);
    };
  }, []);

  if (!renderedTask) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(renderedTask.id, {
      t: t.trim() || renderedTask.t,
      cat,
      pri: (+pri as Priority) || 2,
      st,
      due,
      est: +est || 0,
      who: who.trim(),
      note,
    });
  };

  return (
    <div
      className={`ov${closing ? ' out' : ''}`}
      id="ov"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form
        className="modal"
        id="m-form"
        role="dialog"
        aria-modal="true"
        aria-labelledby="m-h"
        autoComplete="off"
        onSubmit={handleSubmit}
      >
        <h2 id="m-h">Edit task</h2>
        <label>
          Task
          <input
            ref={titleRef}
            id="m-t"
            required
            value={t}
            onChange={(e) => setT(e.target.value)}
          />
        </label>
        <div className="two">
          <label>
            Category
            <GlassSelect
              id="m-cat"
              value={cat}
              onChange={(val) => setCat(val as CategoryKey)}
              options={CAT_OPTIONS}
              ariaLabel="Category"
            />
          </label>
          <label>
            Priority
            <GlassSelect
              id="m-pri"
              value={pri}
              onChange={setPri}
              options={PRI_OPTIONS}
              ariaLabel="Priority"
            />
          </label>
          <label>
            Status
            <GlassSelect
              id="m-st"
              value={st}
              onChange={(val) => setSt(val as StatusKey)}
              options={ST_OPTIONS}
              ariaLabel="Status"
            />
          </label>
          <label>
            Due
            <CalendarInput
              id="m-due"
              value={due}
              onChange={setDue}
              today={today}
              placeholder="No date"
              ariaLabel="Due date"
            />
          </label>
          <label>
            Estimate (min)
            <input
              id="m-est"
              type="number"
              min={5}
              step={5}
              value={est}
              onChange={(e) => setEst(e.target.value)}
            />
          </label>
          <label>
            Waiting on
            <input
              id="m-who"
              placeholder="Person or vendor"
              value={who}
              onChange={(e) => setWho(e.target.value)}
            />
          </label>
        </div>
        <label>
          Notes
          <textarea
            id="m-note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </label>
        <div className="mfoot">
          <button
            type="button"
            className="btn text del"
            id="m-del"
            onClick={() => onDelete(renderedTask.id)}
          >
            Delete
          </button>
          <button type="button" className="btn" id="m-cancel" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn fill">
            Save
          </button>
        </div>
      </form>
    </div>
  );
}
