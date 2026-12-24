import React, { useEffect, useRef, useState } from 'react';
import type { Routine, TimerState } from '../types/dashboard';
import { formatHours, formatTime12, pad } from '../utils/dashboardLogic';
import { SlidingSeg } from './SlidingSeg';
import { TimePickerInput } from './TimePickerInput';

interface SidebarProps {
  routines: Routine[];
  notes: string;
  focusTodayMins: number;
  today: string;
  isNY: boolean;
  showRoutineOnNY: boolean;
  popRid: string | null;
  timer: TimerState;
  displaySeconds: number;
  onShowRoutineOnNY: () => void;
  onToggleRoutine: (id: string) => void;
  onAddRoutine: (time: string, title: string) => void;
  onDeleteRoutine: (id: string) => void;
  onNotesChange: (val: string) => void;
  onTimerToggle: () => void;
  onTimerReset: () => void;
  onTimerSetMins: (mins: number) => void;
  onCopySummary: () => void;
  onClearOldDone: () => void;
}

const TIMER_OPTIONS = [
  { value: 15, label: '15' },
  { value: 25, label: '25' },
  { value: 50, label: '50' },
];

export function Sidebar({
  routines,
  notes,
  focusTodayMins,
  today,
  isNY,
  showRoutineOnNY,
  popRid,
  timer,
  displaySeconds,
  onShowRoutineOnNY,
  onToggleRoutine,
  onAddRoutine,
  onDeleteRoutine,
  onNotesChange,
  onTimerToggle,
  onTimerReset,
  onTimerSetMins,
  onCopySummary,
  onClearOldDone,
}: SidebarProps) {
  const [rtTime, setRtTime] = useState('09:30');
  const [rtTitle, setRtTitle] = useState('');
  const [draftNotes, setDraftNotes] = useState(notes);
  const [notesFocused, setNotesFocused] = useState(false);
  const [armed, setArmed] = useState(false);
  const armTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!notesFocused) setDraftNotes(notes);
  }, [notes, notesFocused]);

  useEffect(() => {
    return () => {
      if (armTimerRef.current !== null) window.clearTimeout(armTimerRef.current);
    };
  }, []);

  const sorted = routines.slice().sort((a, b) => a.time.localeCompare(b.time));
  const doneCount = sorted.filter((x) => x.on === today).length;

  const handleRoutineSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = rtTitle.trim();
    if (!trimmed) return;
    onAddRoutine(rtTime || '09:00', trimmed);
    setRtTitle('');
  };

  const handleClearClick = () => {
    if (armed) {
      setArmed(false);
      if (armTimerRef.current !== null) window.clearTimeout(armTimerRef.current);
      onClearOldDone();
      return;
    }
    setArmed(true);
    if (armTimerRef.current !== null) window.clearTimeout(armTimerRef.current);
    armTimerRef.current = window.setTimeout(() => {
      setArmed(false);
    }, 3000);
  };

  const clockLabel = `${pad(Math.floor(displaySeconds / 60))}:${pad(displaySeconds % 60)}`;
  const timerBtnLabel = timer.end
    ? 'Pause'
    : timer.left < timer.mins * 60
      ? 'Resume'
      : 'Start';

  const rest = isNY && !showRoutineOnNY;

  return (
    <aside className="side panel">
      <section>
        <h2>
          Daily routine{' '}
          <small id="rt-count">
            {rest ? 'Day off' : sorted.length ? `${doneCount} of ${sorted.length}` : ''}
          </small>
        </h2>
        <ul className="rt" id="rt-list">
          {rest ? (
            <li className="mute" style={{ display: 'block', fontSize: 15 }}>
              No routine today.
              <button type="button" className="btn" onClick={onShowRoutineOnNY}>
                Show routine
              </button>
            </li>
          ) : sorted.length ? (
            sorted.map((x) => (
              <li
                key={x.id}
                className={`${x.on === today ? 'done' : ''}${x.id === popRid ? ' pop' : ''}`}
                data-rid={x.id}
              >
                <button
                  type="button"
                  className="chk"
                  aria-label={`Toggle ${x.t}`}
                  onClick={() => onToggleRoutine(x.id)}
                />
                <div>
                  <div className="rtt">{x.t}</div>
                  <time>{formatTime12(x.time)}</time>
                </div>
                <button
                  type="button"
                  className="ghost"
                  aria-label={`Remove ${x.t}`}
                  onClick={() => onDeleteRoutine(x.id)}
                >
                  ×
                </button>
              </li>
            ))
          ) : (
            <li className="mute" style={{ display: 'block', fontSize: 15 }}>
              Add the things you do every day.
            </li>
          )}
        </ul>
        <form className="rtadd" id="rt-form" autoComplete="off" onSubmit={handleRoutineSubmit}>
          <TimePickerInput
            id="rt-time"
            value={rtTime}
            onChange={setRtTime}
            ariaLabel="Time"
          />
          <input
            id="rt-t"
            placeholder="Add routine"
            aria-label="Routine item"
            required
            value={rtTitle}
            onChange={(e) => setRtTitle(e.target.value)}
          />
          <button className="btn" type="submit">
            Add
          </button>
        </form>
      </section>

      <section className="timer">
        <h2>
          Focus{' '}
          <small id="fx-today">
            {focusTodayMins ? `${formatHours(focusTodayMins)} today` : ''}
          </small>
        </h2>
        <SlidingSeg
          options={TIMER_OPTIONS}
          value={timer.mins}
          onChange={onTimerSetMins}
          ariaLabel="Timer length"
          role="group"
        />
        <div className="clock" id="clock">
          {clockLabel}
        </div>
        <div className="tbtns">
          <button type="button" className="btn" id="t-go" onClick={onTimerToggle}>
            {timerBtnLabel}
          </button>
          <button type="button" className="btn text" id="t-reset" onClick={onTimerReset}>
            Reset
          </button>
        </div>
      </section>

      <section>
        <h2>Notes</h2>
        <textarea
          id="notes"
          aria-label="Notes"
          placeholder="Anything to remember"
          value={draftNotes}
          onFocus={() => setNotesFocused(true)}
          onChange={(e) => setDraftNotes(e.target.value)}
          onBlur={() => {
            setNotesFocused(false);
            if (draftNotes !== notes) onNotesChange(draftNotes);
          }}
        />
      </section>

      <section className="acts">
        <button type="button" className="btn" id="copy-sum" onClick={onCopySummary}>
          Copy end-of-day summary
        </button>
        <button type="button" className="btn text" id="clear-done" onClick={handleClearClick}>
          {armed ? 'Tap again to confirm' : 'Clear tasks done before today'}
        </button>
      </section>
    </aside>
  );
}
