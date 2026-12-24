import { onAuthStateChanged, type User } from 'firebase/auth';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AuthGate } from './components/AuthGate';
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
import { auth, authFetch, logOut } from './lib/firebase';
import type {
  CategoryKey,
  DashboardState,
  Priority,
  Routine,
  StatusKey,
  TabKey,
  Task,
  TimerState,
  UIState,
} from './types/dashboard';
import {
  buildEndOfDaySummary,
  CAT,
  DAY_OFF_TOAST,
  formatDate,
  getDayOffDueDate,
  isChristmas,
  isNewYearsDay,
  moveDayOffTasks,
  normalizeEstimate,
  normalizePriority,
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

function emptyDashboard(): DashboardState {
  return {
    ...INITIAL_STATE,
    ts: Date.now(),
    focus: {},
    tasks: [],
    routines: [],
  };
}

export default function App() {
  const today = useMemo(() => ymd(new Date()), []);
  const isXmas = useMemo(() => isChristmas(today), [today]);
  const isNY = useMemo(() => isNewYearsDay(today), [today]);
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [loadingData, setLoadingData] = useState(false);
  const [loadError, setLoadError] = useState('');

  const [state, setState] = useState<DashboardState>(emptyDashboard);
  const [ui, setUi] = useState<UIState>(loadInitialUI);
  const [timer, setTimer] = useState<TimerState>(loadInitialTimer);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [syncText, setSyncText] = useState('');
  const [editId, setEditId] = useState<string | null>(null);
  const [popId, setPopId] = useState<string | null>(null);
  const [newId, setNewId] = useState<string | null>(null);
  const [popRid, setPopRid] = useState<string | null>(null);
  const [showRoutineOnNY, setShowRoutineOnNY] = useState(false);
  const [viewSwapKey, setViewSwapKey] = useState(0);
  const [toast, setToast] = useState<{ msg: string; canUndo: boolean; seq: number } | null>(null);

  const stateRef = useRef<DashboardState>(state);
  const undoRef = useRef<string[]>([]);
  const toastTimerRef = useRef<number | null>(null);
  const syncTimerRef = useRef<number | null>(null);
  const flashTimerRef = useRef<number | null>(null);
  const titleInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    document.documentElement.classList.toggle('xmas', isXmas);
    document.documentElement.classList.toggle('ny', isNY);
    document.documentElement.classList.toggle('rton', showRoutineOnNY);
    return () => {
      document.documentElement.classList.remove('xmas', 'ny', 'rton');
    };
  }, [isXmas, isNY, showRoutineOnNY]);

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

  const markSaving = useCallback(() => {
    setSyncText('Saving…');
    if (syncTimerRef.current !== null) window.clearTimeout(syncTimerRef.current);
  }, []);

  const markSaved = useCallback((quiet = false) => {
    if (syncTimerRef.current !== null) window.clearTimeout(syncTimerRef.current);
    syncTimerRef.current = window.setTimeout(
      () => {
        setSyncText('Saved');
      },
      quiet ? 250 : 600,
    );
  }, []);

  const markSaveError = useCallback(() => {
    if (syncTimerRef.current !== null) window.clearTimeout(syncTimerRef.current);
    setSyncText('Not saved');
  }, []);

  const pushUndo = useCallback((snapshot: DashboardState) => {
    undoRef.current.push(JSON.stringify(snapshot));
    if (undoRef.current.length > 30) undoRef.current.shift();
  }, []);

  const fetchDashboard = useCallback(async () => {
    setLoadingData(true);
    setLoadError('');
    try {
      const res = await authFetch('/api/dashboard');
      const contentType = res.headers.get('content-type') || '';
      if (!res.ok) {
        const body = contentType.includes('application/json')
          ? ((await res.json().catch(() => null)) as { error?: string } | null)
          : null;
        throw new Error(
          body?.error ||
            (res.status === 404
              ? 'Backend API (/api/dashboard) is not reachable on this host.'
              : `Could not load your dashboard (HTTP ${res.status}).`),
        );
      }
      if (!contentType.includes('application/json')) {
        throw new Error(
          'Backend API (/api/dashboard) did not return JSON. Make sure you are using the AI Studio hosted URL.',
        );
      }
      const data = (await res.json()) as DashboardState;
      const rawTasks = Array.isArray(data.tasks) ? data.tasks : [];
      const normalizedTasks = rawTasks.map((t) => ({
        ...t,
        cat: CAT[t.cat] ? t.cat : 'general',
        pri: normalizePriority(t.pri),
        est: normalizeEstimate(t.est),
      }));
      const { tasks: rolledTasks, movedTasks } = moveDayOffTasks(normalizedTasks);
      setState({
        ts: data.ts || Date.now(),
        notes: typeof data.notes === 'string' ? data.notes : '',
        focus: data.focus || {},
        tasks: rolledTasks,
        routines: Array.isArray(data.routines) ? data.routines : [],
        applied: [],
        synced: [],
      });
      undoRef.current = [];
      setSyncText('Saved');
      if (movedTasks.length > 0) {
        showToast(DAY_OFF_TOAST, false);
        void Promise.all(
          movedTasks.map((mt) =>
            authFetch(`/api/tasks/${encodeURIComponent(mt.id)}`, {
              method: 'PATCH',
              body: JSON.stringify({ due: mt.due }),
            }),
          ),
        ).catch((err) => console.error('Day-off rollover persist failed:', err));
      }
    } catch (error) {
      console.error('Dashboard load error:', error);
      setLoadError(
        error instanceof Error && error.message
          ? error.message
          : 'Could not load your saved data. Please try again.',
      );
    } finally {
      setLoadingData(false);
    }
  }, [showToast]);

  useEffect(() => {
    if (!auth) {
      setAuthReady(true);
      return;
    }
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        setState(emptyDashboard());
        undoRef.current = [];
        setLoadError('');
        setSyncText('');
      }
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (user) {
      void fetchDashboard();
    }
  }, [user, fetchDashboard]);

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

  const persistFocusSession = useCallback(
    async (doneMins: number) => {
      const prev = stateRef.current;
      setState((cur) => ({
        ...cur,
        focus: {
          ...cur.focus,
          [today]: (cur.focus[today] || 0) + doneMins,
        },
      }));
      markSaving();
      try {
        const res = await authFetch('/api/focus', {
          method: 'POST',
          body: JSON.stringify({ day: today, minutes: doneMins }),
        });
        if (!res.ok) throw new Error('Failed to save focus session.');
        const data = (await res.json()) as { focus: Record<string, number> };
        setState((cur) => ({ ...cur, focus: data.focus }));
        markSaved();
      } catch (error) {
        console.error('Focus save failed:', error);
        setState(prev);
        markSaveError();
        showToast('Could not save focus session.', false);
      }
    },
    [today, markSaving, markSaved, markSaveError, showToast],
  );

  useEffect(() => {
    if (!timer.end || !user) return;
    const s = Math.max(0, Math.round((timer.end - nowMs) / 1000));
    if (s === 0) {
      const doneMins = timer.mins;
      setTimer((prev) => ({ ...prev, end: null, left: prev.mins * 60 }));
      void persistFocusSession(doneMins);
      showToast(`${doneMins}-minute focus session done`, false);
    }
  }, [timer.end, timer.mins, nowMs, user, persistFocusSession, showToast]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        e.key.toLowerCase() === 'n' &&
        !e.metaKey &&
        !e.ctrlKey &&
        !editId &&
        user &&
        target &&
        !/INPUT|TEXTAREA|SELECT/.test(target.tagName)
      ) {
        e.preventDefault();
        titleInputRef.current?.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [editId, user]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
      if (syncTimerRef.current !== null) window.clearTimeout(syncTimerRef.current);
      if (flashTimerRef.current !== null) window.clearTimeout(flashTimerRef.current);
    };
  }, []);

  const handleUndo = async () => {
    const prevRaw = undoRef.current.pop();
    setToast(null);
    if (!prevRaw) return;
    const current = stateRef.current;
    const restoredRaw = JSON.parse(prevRaw) as DashboardState;
    const { tasks: rolledTasks, movedTasks } = moveDayOffTasks(restoredRaw.tasks || []);
    const restored: DashboardState = { ...restoredRaw, tasks: rolledTasks };
    setState(restored);
    markSaving();
    try {
      const res = await authFetch('/api/dashboard/restore', {
        method: 'PUT',
        body: JSON.stringify({
          tasks: restored.tasks,
          routines: restored.routines,
          notes: restored.notes,
          focus: restored.focus,
        }),
      });
      if (!res.ok) throw new Error('Failed to undo.');
      const saved = (await res.json()) as DashboardState;
      setState(saved);
      markSaved();
      if (movedTasks.length > 0) showToast(DAY_OFF_TOAST, false);
    } catch (error) {
      console.error('Undo failed:', error);
      setState(current);
      markSaveError();
      showToast('Could not undo change.', false);
    }
  };

  const handleTabChange = (tab: TabKey) => {
    if (tab !== ui.tab) {
      setUi((prev) => ({ ...prev, tab }));
      setViewSwapKey((k) => k + 1);
    }
  };

  const handleAddTask = async (draft: {
    t: string;
    cat: CategoryKey;
    pri: Priority;
    due: string;
    est: number;
  }) => {
    const prev = stateRef.current;
    const nid = uid();
    const dayOff = getDayOffDueDate(draft.due, 'todo');
    const nextTask: Task = {
      id: nid,
      t: draft.t,
      cat: draft.cat,
      pri: normalizePriority(draft.pri),
      due: dayOff.due,
      est: normalizeEstimate(draft.est),
      st: 'todo',
      who: '',
      note: '',
      doneAt: null,
    };
    pushUndo(prev);
    flash({ n: nid });
    setState((cur) => ({ ...cur, tasks: [...cur.tasks, nextTask] }));
    showToast(dayOff.moved ? DAY_OFF_TOAST : 'Task added', true);
    markSaving();
    try {
      const res = await authFetch('/api/tasks', {
        method: 'POST',
        body: JSON.stringify(nextTask),
      });
      if (!res.ok) throw new Error('Failed to add task.');
      markSaved();
    } catch (error) {
      console.error('Add task failed:', error);
      setState(prev);
      markSaveError();
      showToast('Could not save task.', false);
    }
  };

  const patchTask = async (
    id: string,
    updates: Partial<Omit<Task, 'id'>>,
    toastMsg: string,
    popOnDone = false,
  ) => {
    const prev = stateRef.current;
    const existing = prev.tasks.find((t) => t.id === id);
    if (!existing) return;
    pushUndo(prev);
    if (popOnDone) flash({ p: updates.st === 'done' ? id : null });
    setState((cur) => ({
      ...cur,
      tasks: cur.tasks.map((t) => (t.id === id ? { ...t, ...updates } : t)),
    }));
    showToast(toastMsg, true);
    markSaving();
    try {
      const res = await authFetch(`/api/tasks/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify(updates),
      });
      if (!res.ok) throw new Error('Failed to update task.');
      markSaved();
    } catch (error) {
      console.error('Update task failed:', error);
      setState(prev);
      markSaveError();
      showToast('Could not update task.', false);
    }
  };

  const handleToggleTask = (id: string) => {
    const existing = stateRef.current.tasks.find((t) => t.id === id);
    if (!existing) return;
    const nextSt: StatusKey = existing.st === 'done' ? 'todo' : 'done';
    void patchTask(
      id,
      { st: nextSt, doneAt: nextSt === 'done' ? today : null },
      nextSt === 'done' ? `Completed: ${existing.t}` : `Reopened: ${existing.t}`,
      true,
    );
  };

  const handleStatusChange = (id: string, status: StatusKey) => {
    const existing = stateRef.current.tasks.find((t) => t.id === id);
    if (!existing || existing.st === status) return;
    void patchTask(
      id,
      { st: status, doneAt: status === 'done' ? today : null },
      `${STN[status]}: ${existing.t}`,
      true,
    );
  };

  const handleMoveBoardStatus = (id: string, status: StatusKey) => {
    const existing = stateRef.current.tasks.find((t) => t.id === id);
    if (!existing || existing.st === status) return;
    void patchTask(
      id,
      { st: status, doneAt: status === 'done' ? today : null },
      `Moved to ${STN[status]}`,
      false,
    );
  };

  const handleMoveWeekDay = (id: string, day: string) => {
    const existing = stateRef.current.tasks.find((t) => t.id === id);
    if (!existing) return;
    const dayOff = getDayOffDueDate(day, existing.st);
    if (existing.due === dayOff.due && !dayOff.moved) return;
    void patchTask(
      id,
      { due: dayOff.due },
      dayOff.moved
        ? DAY_OFF_TOAST
        : `Moved to ${formatDate(dayOff.due, { weekday: 'short', day: 'numeric', month: 'short' })}`,
      false,
    );
  };

  const handleSaveEdit = (id: string, updates: Omit<Task, 'id' | 'doneAt'>) => {
    const existing = stateRef.current.tasks.find((t) => t.id === id);
    if (!existing) return;
    const doneAt = updates.st !== existing.st ? (updates.st === 'done' ? today : null) : existing.doneAt;
    const dayOff = getDayOffDueDate(updates.due, updates.st);
    setEditId(null);
    void patchTask(
      id,
      {
        ...updates,
        pri: normalizePriority(updates.pri),
        est: normalizeEstimate(updates.est),
        due: dayOff.due,
        doneAt,
      },
      dayOff.moved ? DAY_OFF_TOAST : 'Task updated',
      false,
    );
  };

  const handleDeleteTask = async (id: string) => {
    const prev = stateRef.current;
    pushUndo(prev);
    setEditId(null);
    setState((cur) => ({ ...cur, tasks: cur.tasks.filter((t) => t.id !== id) }));
    showToast('Task deleted', true);
    markSaving();
    try {
      const res = await authFetch(`/api/tasks/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('Failed to delete task.');
      markSaved();
    } catch (error) {
      console.error('Delete task failed:', error);
      setState(prev);
      markSaveError();
      showToast('Could not delete task.', false);
    }
  };

  const handleToggleRoutine = async (id: string) => {
    const prev = stateRef.current;
    const existing = prev.routines.find((r) => r.id === id);
    if (!existing) return;
    const nextOn = existing.on === today ? '' : today;
    flash({ r: nextOn === today ? id : null });
    setState((cur) => ({
      ...cur,
      routines: cur.routines.map((r) => (r.id === id ? { ...r, on: nextOn } : r)),
    }));
    markSaving();
    try {
      const res = await authFetch(`/api/routines/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify({ on: nextOn }),
      });
      if (!res.ok) throw new Error('Failed to update routine.');
      markSaved(true);
    } catch (error) {
      console.error('Toggle routine failed:', error);
      setState(prev);
      markSaveError();
      showToast('Could not update routine.', false);
    }
  };

  const handleAddRoutine = async (time: string, t: string) => {
    const prev = stateRef.current;
    const routine: Routine = { id: uid(), time, t, on: '' };
    setState((cur) => ({ ...cur, routines: [...cur.routines, routine] }));
    markSaving();
    try {
      const res = await authFetch('/api/routines', {
        method: 'POST',
        body: JSON.stringify(routine),
      });
      if (!res.ok) throw new Error('Failed to add routine.');
      markSaved();
    } catch (error) {
      console.error('Add routine failed:', error);
      setState(prev);
      markSaveError();
      showToast('Could not save routine.', false);
    }
  };

  const handleDeleteRoutine = async (id: string) => {
    const prev = stateRef.current;
    pushUndo(prev);
    setState((cur) => ({ ...cur, routines: cur.routines.filter((r) => r.id !== id) }));
    showToast('Routine removed', true);
    markSaving();
    try {
      const res = await authFetch(`/api/routines/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('Failed to delete routine.');
      markSaved();
    } catch (error) {
      console.error('Delete routine failed:', error);
      setState(prev);
      markSaveError();
      showToast('Could not remove routine.', false);
    }
  };

  const handleNotesChange = async (notes: string) => {
    const prev = stateRef.current;
    setState((cur) => ({ ...cur, notes }));
    markSaving();
    try {
      const res = await authFetch('/api/notes', {
        method: 'PUT',
        body: JSON.stringify({ notes }),
      });
      if (!res.ok) throw new Error('Failed to save notes.');
      markSaved();
    } catch (error) {
      console.error('Save notes failed:', error);
      setState(prev);
      markSaveError();
      showToast('Could not save notes.', false);
    }
  };

  const handleCopySummary = async () => {
    const text = buildEndOfDaySummary(state.tasks, today);
    try {
      await navigator.clipboard.writeText(text);
      showToast('Summary copied', false);
    } catch {
      void handleNotesChange(text);
      showToast('Copy blocked here. Summary placed in Notes.', false);
    }
  };

  const handleClearOldDone = async () => {
    const prev = stateRef.current;
    const removedCount = prev.tasks.filter(
      (t) => t.st === 'done' && t.doneAt && t.doneAt < today,
    ).length;
    pushUndo(prev);
    setState((cur) => ({
      ...cur,
      tasks: cur.tasks.filter((t) => !(t.st === 'done' && t.doneAt && t.doneAt < today)),
    }));
    showToast(`${removedCount} cleared`, true);
    markSaving();
    try {
      const res = await authFetch('/api/tasks/clear-old-done', {
        method: 'POST',
        body: JSON.stringify({ beforeDate: today }),
      });
      if (!res.ok) throw new Error('Failed to clear completed tasks.');
      markSaved();
    } catch (error) {
      console.error('Clear old done failed:', error);
      setState(prev);
      markSaveError();
      showToast('Could not clear completed tasks.', false);
    }
  };

  const handleSignOut = async () => {
    try {
      await logOut();
    } catch (error) {
      console.error('Sign-out failed:', error);
      showToast('Could not sign out.', false);
    }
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

  if (!authReady) {
    return (
      <main className="min-h-screen flex items-center justify-center px-6">
        <div className="text-[15px] text-[var(--mute)]">Loading…</div>
      </main>
    );
  }

  if (!user) {
    return <AuthGate />;
  }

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
        onAddTask={(draft) => {
          void handleAddTask(draft);
        }}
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
        <button
          type="button"
          className="btn text !min-h-[38px] !px-3 !text-[13px]"
          title={user.email || 'Signed in'}
          onClick={() => {
            void handleSignOut();
          }}
        >
          Sign out
        </button>
      </nav>

      {loadError && (
        <div className="wrap pt-4">
          <div className="panel p-4 flex flex-wrap items-center justify-between gap-3" role="alert">
            <span className="text-[15px] text-[var(--red-l)]">{loadError}</span>
            <button
              type="button"
              className="btn"
              onClick={() => {
                void fetchDashboard();
              }}
            >
              Retry
            </button>
          </div>
        </div>
      )}

      <main className={`wrap grid${isWide ? ' wide' : ''}`}>
        <section
          key={viewSwapKey}
          id="view"
          className={viewSwapKey > 0 ? 'swap' : undefined}
          aria-live="polite"
        >
          {loadingData && state.tasks.length === 0 ? (
            <div className="panel empty">
              <p>Loading your tasks…</p>
            </div>
          ) : (
            <>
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
                  onOpenAll={() => handleTabChange('all')}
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
            </>
          )}
        </section>

        <Sidebar
          routines={state.routines}
          notes={state.notes}
          focusTodayMins={state.focus[today] || 0}
          today={today}
          isNY={isNY}
          showRoutineOnNY={showRoutineOnNY}
          popRid={popRid}
          timer={timer}
          displaySeconds={displaySeconds}
          onShowRoutineOnNY={() => setShowRoutineOnNY(true)}
          onToggleRoutine={(id) => {
            void handleToggleRoutine(id);
          }}
          onAddRoutine={(time, t) => {
            void handleAddRoutine(time, t);
          }}
          onDeleteRoutine={(id) => {
            void handleDeleteRoutine(id);
          }}
          onNotesChange={(notes) => {
            void handleNotesChange(notes);
          }}
          onTimerToggle={handleTimerToggle}
          onTimerReset={handleTimerReset}
          onTimerSetMins={handleTimerSetMins}
          onCopySummary={() => {
            void handleCopySummary();
          }}
          onClearOldDone={() => {
            void handleClearOldDone();
          }}
        />
      </main>

      <EditModal
        task={editingTask}
        today={today}
        onSave={handleSaveEdit}
        onDelete={(id) => {
          void handleDeleteTask(id);
        }}
        onClose={() => setEditId(null)}
      />

      {toast && (
        <div key={toast.seq} className="toast" id="toast" role="status">
          <span id="toast-t">{toast.msg}</span>
          {toast.canUndo && (
            <button
              type="button"
              id="toast-u"
              onClick={() => {
                void handleUndo();
              }}
            >
              Undo
            </button>
          )}
        </div>
      )}
    </>
  );
}
