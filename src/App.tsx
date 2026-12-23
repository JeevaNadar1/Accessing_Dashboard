import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { EditModal } from './components/EditModal';
import { Header } from './components/Header';
import { Sidebar } from './components/Sidebar';
import { SlidingSeg } from './components/SlidingSeg';
import { AllView } from './components/views/AllView';
import { BoardView } from './components/views/BoardView';
import { InsightsView } from './components/views/InsightsView';
import { TodayView } from './components/views/TodayView';
import { WeekView } from './components/views/WeekView';
import { INITIAL_STATE } from './data/initialState';
import type {
  CategoryKey,
  DashboardState,
  Priority,
  StatusKey,
  TabKey,
  Task,
  TimerState,
  UIState,
} from './types/dashboard';
import {
  buildEndOfDaySummary,
  CAT,
  formatDate,
  normalizeState,
  STN,
  uid,
  ymd,
} from './utils/dashboardLogic';

const TAB_OPTIONS: { value: TabKey; label: string }[] = [
  { value: 'today', label: 'Today' },
  { value: 'board', label: 'Board' },
  { value: 'week', label: 'Week' },
  { value: 'all', label: 'All' },
  { value: 'insights', label: 'Insights' },
];

const DEFAULT_UI: UIState = {
  tab: 'today',
  q: '',
  fc: '',
  fp: '',
  fs: 'open',
  wk: 0,
};

const DEFAULT_TIMER: TimerState = {
  mins: 25,
  end: null,
  left: 1500,
};

function loadInitialState(): DashboardState {
  let local: DashboardState | null = null;
  try {
    if (!localStorage.getItem('jt2-tasks-cleared-v1')) {
      localStorage.removeItem('jt2-dash');
      localStorage.setItem('jt2-tasks-cleared-v1', '1');
      localStorage.setItem('jt2-routines-cleared-v1', '1');
    } else {
      local = JSON.parse(localStorage.getItem('jt2-dash') || 'null');
      if (!localStorage.getItem('jt2-routines-cleared-v1')) {
        if (local && typeof local === 'object') {
          local = { ...local, routines: [] };
          localStorage.setItem('jt2-dash', JSON.stringify(local));
        }
        localStorage.setItem('jt2-routines-cleared-v1', '1');
      }
    }
  } catch {
    local = null;
  }
  return normalizeState(local, INITIAL_STATE);
}

function loadInitialUI(): UIState {
  const ui: UIState = { ...DEFAULT_UI };
  try {
    const saved = JSON.parse(localStorage.getItem('jt2-ui') || '{}');
    if (saved && typeof saved === 'object') Object.assign(ui, saved);
  } catch {
    // ignore malformed storage
  }
  if (ui.fc && !CAT[ui.fc as CategoryKey]) ui.fc = '';
  return ui;
}

function loadInitialTimer(): TimerState {
  const t: TimerState = { ...DEFAULT_TIMER };
  try {
    const saved = JSON.parse(localStorage.getItem('jt2-timer') || '{}');
    if (saved && typeof saved === 'object') Object.assign(t, saved);
  } catch {
    // ignore malformed storage
  }
  return t;
}

export default function App() {
  const today = useMemo(() => ymd(new Date()), []);
  const [state, setState] = useState<DashboardState>(loadInitialState);
  const [ui, setUi] = useState<UIState>(loadInitialUI);
  const [timer, setTimer] = useState<TimerState>(loadInitialTimer);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [syncText, setSyncText] = useState('');
  const [editId, setEditId] = useState<string | null>(null);
  const [popId, setPopId] = useState<string | null>(null);
  const [newId, setNewId] = useState<string | null>(null);
  const [popRid, setPopRid] = useState<string | null>(null);
  const [viewSwapKey, setViewSwapKey] = useState(0);
  const [toast, setToast] = useState<{ msg: string; canUndo: boolean; seq: number } | null>(null);

  const undoRef = useRef<string[]>([]);
  const toastTimerRef = useRef<number | null>(null);
  const syncTimerRef = useRef<number | null>(null);
  const flashTimerRef = useRef<number | null>(null);
  const titleInputRef = useRef<HTMLInputElement | null>(null);

  const showToast = useCallback((msg: string, canUndo: boolean) => {
    setToast((prev) => ({ msg, canUndo, seq: (prev?.seq || 0) + 1 }));
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 5000);
  }, []);

  const flash = useCallback((opts: { p?: string | null; n?: string | null; r?: string | null }) => {
    if ('p' in opts) setPopId(opts.p ?? null);
    if ('n' in opts) setNewId(opts.n ?? null);
    if ('r' in opts) setPopRid(opts.r ?? null);
    if (flashTimerRef.current !== null) window.clearTimeout(flashTimerRef.current);
    flashTimerRef.current = window.setTimeout(() => {
      setPopId(null);
      setNewId(null);
      setPopRid(null);
    }, 800);
  }, []);

  const persistState = useCallback((next: DashboardState, quiet = false) => {
    const stamped = { ...next, ts: Date.now() };
    try {
      localStorage.setItem('jt2-dash', JSON.stringify(stamped));
    } catch {
      // ignore storage quota errors
    }
    setSyncText('Saving…');
    if (syncTimerRef.current !== null) window.clearTimeout(syncTimerRef.current);
    syncTimerRef.current = window.setTimeout(
      () => {
        setSyncText('Saved in this browser');
      },
      quiet ? 400 : 1200,
    );
    return stamped;
  }, []);

  const commitState = useCallback(
    (updater: (prev: DashboardState) => DashboardState, options?: { undoable?: boolean; quiet?: boolean }) => {
      setState((prev) => {
        if (options?.undoable !== false) {
          undoRef.current.push(JSON.stringify(prev));
          if (undoRef.current.length > 30) undoRef.current.shift();
        }
        const next = updater(prev);
        return persistState(next, options?.quiet);
      });
    },
    [persistState],
  );

  useEffect(() => {
    try {
      localStorage.setItem('jt2-ui', JSON.stringify(ui));
    } catch {
      // ignore storage errors
    }
  }, [ui]);

  useEffect(() => {
    try {
      localStorage.setItem('jt2-timer', JSON.stringify(timer));
    } catch {
      // ignore storage errors
    }
  }, [timer]);

  useEffect(() => {
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!timer.end) return;
    const s = Math.max(0, Math.round((timer.end - nowMs) / 1000));
    if (s === 0) {
      const doneMins = timer.mins;
      setTimer((prev) => ({ ...prev, end: null, left: prev.mins * 60 }));
      commitState(
        (prev) => ({
          ...prev,
          focus: {
            ...prev.focus,
            [today]: (prev.focus[today] || 0) + doneMins,
          },
        }),
        { undoable: false },
      );
      showToast(`${doneMins}-minute focus session done`, false);
    }
  }, [timer.end, timer.mins, nowMs, commitState, today, showToast]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        e.key.toLowerCase() === 'n' &&
        !e.metaKey &&
        !e.ctrlKey &&
        !editId &&
        target &&
        !/INPUT|TEXTAREA|SELECT/.test(target.tagName)
      ) {
        e.preventDefault();
        titleInputRef.current?.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [editId]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
      if (syncTimerRef.current !== null) window.clearTimeout(syncTimerRef.current);
      if (flashTimerRef.current !== null) window.clearTimeout(flashTimerRef.current);
    };
  }, []);

  const handleUndo = () => {
    const prevRaw = undoRef.current.pop();
    if (prevRaw) {
      const restored = JSON.parse(prevRaw) as DashboardState;
      setState(persistState(restored));
    }
    setToast(null);
  };

  const handleTabChange = (tab: TabKey) => {
    if (tab !== ui.tab) {
      setUi((prev) => ({ ...prev, tab }));
      setViewSwapKey((k) => k + 1);
    }
  };

  const handleAddTask = (draft: {
    t: string;
    cat: CategoryKey;
    pri: Priority;
    due: string;
    est: number;
  }) => {
    const nid = uid();
    flash({ n: nid });
    commitState((prev) => ({
      ...prev,
      tasks: [
        ...prev.tasks,
        {
          id: nid,
          t: draft.t,
          cat: draft.cat,
          pri: draft.pri,
          due: draft.due,
          est: draft.est,
          st: 'todo',
          who: '',
          note: '',
          doneAt: null,
        },
      ],
    }));
    showToast('Task added', true);
  };

  const handleToggleTask = (id: string) => {
    const existing = state.tasks.find((t) => t.id === id);
    if (!existing) return;
    const nextSt: StatusKey = existing.st === 'done' ? 'todo' : 'done';
    flash({ p: nextSt === 'done' ? id : null });
    commitState((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) =>
        t.id === id ? { ...t, st: nextSt, doneAt: nextSt === 'done' ? today : null } : t,
      ),
    }));
    showToast(nextSt === 'done' ? `Completed: ${existing.t}` : `Reopened: ${existing.t}`, true);
  };

  const handleStatusChange = (id: string, status: StatusKey) => {
    const existing = state.tasks.find((t) => t.id === id);
    if (!existing || existing.st === status) return;
    flash({ p: status === 'done' ? id : null });
    commitState((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) =>
        t.id === id ? { ...t, st: status, doneAt: status === 'done' ? today : null } : t,
      ),
    }));
    showToast(`${STN[status]}: ${existing.t}`, true);
  };

  const handleMoveBoardStatus = (id: string, status: StatusKey) => {
    const existing = state.tasks.find((t) => t.id === id);
    if (!existing || existing.st === status) return;
    commitState((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) =>
        t.id === id ? { ...t, st: status, doneAt: status === 'done' ? today : null } : t,
      ),
    }));
    showToast(`Moved to ${STN[status]}`, true);
  };

  const handleMoveWeekDay = (id: string, day: string) => {
    const existing = state.tasks.find((t) => t.id === id);
    if (!existing || existing.due === day) return;
    commitState((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) => (t.id === id ? { ...t, due: day } : t)),
    }));
    showToast(`Moved to ${formatDate(day, { weekday: 'short', day: 'numeric', month: 'short' })}`, true);
  };

  const handleSaveEdit = (id: string, updates: Omit<Task, 'id' | 'doneAt'>) => {
    commitState((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) => {
        if (t.id !== id) return t;
        const doneAt = updates.st !== t.st ? (updates.st === 'done' ? today : null) : t.doneAt;
        return { ...t, ...updates, doneAt };
      }),
    }));
    setEditId(null);
    showToast('Task updated', true);
  };

  const handleDeleteTask = (id: string) => {
    commitState((prev) => ({
      ...prev,
      tasks: prev.tasks.filter((t) => t.id !== id),
    }));
    setEditId(null);
    showToast('Task deleted', true);
  };

  const handleToggleRoutine = (id: string) => {
    const existing = state.routines.find((r) => r.id === id);
    if (!existing) return;
    const nextOn = existing.on === today ? '' : today;
    flash({ r: nextOn === today ? id : null });
    commitState(
      (prev) => ({
        ...prev,
        routines: prev.routines.map((r) => (r.id === id ? { ...r, on: nextOn } : r)),
      }),
      { undoable: false, quiet: true },
    );
  };

  const handleAddRoutine = (time: string, t: string) => {
    commitState(
      (prev) => ({
        ...prev,
        routines: [...prev.routines, { id: uid(), time, t, on: '' }],
      }),
      { undoable: false },
    );
  };

  const handleDeleteRoutine = (id: string) => {
    commitState((prev) => ({
      ...prev,
      routines: prev.routines.filter((r) => r.id !== id),
    }));
    showToast('Routine removed', true);
  };

  const handleNotesChange = (notes: string) => {
    commitState((prev) => ({ ...prev, notes }), { undoable: false });
  };

  const handleCopySummary = async () => {
    const text = buildEndOfDaySummary(state.tasks, today);
    try {
      await navigator.clipboard.writeText(text);
      showToast('Summary copied', false);
    } catch {
      handleNotesChange(text);
      showToast('Copy blocked here. Summary placed in Notes.', false);
    }
  };

  const handleClearOldDone = () => {
    const removedCount = state.tasks.filter(
      (t) => t.st === 'done' && t.doneAt && t.doneAt < today,
    ).length;
    commitState((prev) => ({
      ...prev,
      tasks: prev.tasks.filter((t) => !(t.st === 'done' && t.doneAt && t.doneAt < today)),
    }));
    showToast(`${removedCount} cleared`, true);
  };

  const handleTimerToggle = () => {
    const now = Date.now();
    setNowMs(now);
    setTimer((prev) => {
      if (prev.end) {
        return { ...prev, left: Math.max(0, Math.round((prev.end - now) / 1000)), end: null };
      }
      return { ...prev, end: now + prev.left * 1000 };
    });
  };

  const handleTimerReset = () => {
    setTimer((prev) => ({ ...prev, end: null, left: prev.mins * 60 }));
  };

  const handleTimerSetMins = (mins: number) => {
    setTimer({ mins, end: null, left: mins * 60 });
  };

  const displaySeconds = timer.end
    ? Math.max(0, Math.round((timer.end - nowMs) / 1000))
    : timer.left;

  const editingTask = editId ? state.tasks.find((t) => t.id === editId) || null : null;
  const isWide = ui.tab === 'board' || ui.tab === 'week';

  return (
    <>
      <Header
        tasks={state.tasks}
        today={today}
        titleInputRef={titleInputRef}
        onAddTask={handleAddTask}
      />

      <nav className="tabbar" id="tabs">
        <SlidingSeg
          options={TAB_OPTIONS}
          value={ui.tab}
          onChange={handleTabChange}
          ariaLabel="Views"
          role="tablist"
          itemRole="tab"
          className="seg panel float"
        />
        <span className="sync" id="sync">
          {syncText}
        </span>
      </nav>

      <main className={`wrap grid${isWide ? ' wide' : ''}`}>
        <section
          key={viewSwapKey}
          id="view"
          className={viewSwapKey > 0 ? 'swap' : undefined}
          aria-live="polite"
        >
          {ui.tab === 'today' && (
            <TodayView
              tasks={state.tasks}
              today={today}
              popId={popId}
              newId={newId}
              onToggle={handleToggleTask}
              onStatusChange={handleStatusChange}
              onEdit={setEditId}
              onFocusAdd={() => {
                window.scrollTo({ top: 0 });
                titleInputRef.current?.focus();
              }}
            />
          )}
          {ui.tab === 'board' && (
            <BoardView
              tasks={state.tasks}
              today={today}
              onMoveStatus={handleMoveBoardStatus}
              onEdit={setEditId}
            />
          )}
          {ui.tab === 'week' && (
            <WeekView
              tasks={state.tasks}
              today={today}
              weekOffset={ui.wk}
              onChangeWeek={(delta) =>
                setUi((prev) => ({
                  ...prev,
                  wk: delta === 'reset' ? 0 : prev.wk + delta,
                }))
              }
              onMoveDay={handleMoveWeekDay}
              onEdit={setEditId}
            />
          )}
          {ui.tab === 'all' && (
            <AllView
              tasks={state.tasks}
              ui={ui}
              today={today}
              popId={popId}
              newId={newId}
              onUpdateFilter={(patch) => setUi((prev) => ({ ...prev, ...patch }))}
              onResetFilters={() =>
                setUi((prev) => ({ ...prev, q: '', fc: '', fp: '', fs: 'open' }))
              }
              onToggle={handleToggleTask}
              onStatusChange={handleStatusChange}
              onEdit={setEditId}
            />
          )}
          {ui.tab === 'insights' && <InsightsView state={state} today={today} />}
        </section>

        <Sidebar
          routines={state.routines}
          notes={state.notes}
          focusTodayMins={state.focus[today] || 0}
          today={today}
          popRid={popRid}
          timer={timer}
          displaySeconds={displaySeconds}
          onToggleRoutine={handleToggleRoutine}
          onAddRoutine={handleAddRoutine}
          onDeleteRoutine={handleDeleteRoutine}
          onNotesChange={handleNotesChange}
          onTimerToggle={handleTimerToggle}
          onTimerReset={handleTimerReset}
          onTimerSetMins={handleTimerSetMins}
          onCopySummary={handleCopySummary}
          onClearOldDone={handleClearOldDone}
        />
      </main>

      <EditModal
        task={editingTask}
        today={today}
        onSave={handleSaveEdit}
        onDelete={handleDeleteTask}
        onClose={() => setEditId(null)}
      />

      {toast && (
        <div key={toast.seq} className="toast" id="toast" role="status">
          <span id="toast-t">{toast.msg}</span>
          {toast.canUndo && (
            <button type="button" id="toast-u" onClick={handleUndo}>
              Undo
            </button>
          )}
        </div>
      )}
    </>
  );
}
