import type {
  CategoryKey,
  CategoryMeta,
  DashboardState,
  Priority,
  StatusKey,
  StatusMeta,
  Task,
  UIState,
} from '../types/dashboard';

export const NY_DAY = '2027-01-01';
export const NY_NEXT_DAY = '2027-01-02';
export const DAY_OFF_TOAST = '1 Jan is a day off. Moved to Sat, 2 Jan';

export const isChristmas = (day: string): boolean => day.endsWith('-12-25');
export const isNewYearsDay = (day: string): boolean => day === NY_DAY;

const PRIORITY_MAP: Record<string, Priority> = {
  '1': 1,
  '2': 2,
  '3': 3,
  urgent: 1,
  high: 1,
  med: 2,
  medium: 2,
  normal: 2,
  low: 3,
};

export function normalizePriority(value: unknown): Priority {
  if (value === 1 || value === 2 || value === 3) return value;
  const key = String(value ?? '').trim().toLowerCase().replace(/^p/, '');
  return PRIORITY_MAP[key] ?? 2;
}

export function normalizeEstimate(value: unknown): number {
  if (value === '' || value === null || value === undefined) return 30;
  const n = Number(value);
  return Number.isFinite(n) ? n : 30;
}

export function getDayOffDueDate(due: string, st: StatusKey): { due: string; moved: boolean } {
  if (due === NY_DAY && st !== 'done') {
    return { due: NY_NEXT_DAY, moved: true };
  }
  return { due, moved: false };
}

export function moveDayOffTasks(tasks: Task[]): { tasks: Task[]; movedTasks: Task[] } {
  const movedTasks: Task[] = [];
  const next = tasks.map((t) => {
    const res = getDayOffDueDate(t.due, t.st);
    if (res.moved) {
      const updated = { ...t, due: res.due };
      movedTasks.push(updated);
      return updated;
    }
    return t;
  });
  return { tasks: next, movedTasks };
}

export const CATS: CategoryMeta[] = [
  { k: 'general', n: 'General', c: '#DADCE0' },
  { k: 'fluid', n: 'Fluid AI', c: '#b0a3ff' },
  { k: 'indoeuro', n: 'Indo Euro', c: '#EA4335' },
  { k: 'alps', n: 'Alps Concepts', c: '#E37400' },
];

export const CAT: Record<CategoryKey, CategoryMeta> = Object.fromEntries(
  CATS.map((c) => [c.k, c]),
) as Record<CategoryKey, CategoryMeta>;

export const ST: StatusMeta[] = [
  { k: 'todo', n: 'To do', c: '#9AA0A6' },
  { k: 'doing', n: 'In progress', c: '#b0a3ff' },
  { k: 'wait', n: 'Waiting on', c: '#FBBC04' },
  { k: 'done', n: 'Completed', c: '#d2ff85' },
];

export const STN: Record<StatusKey, string> = Object.fromEntries(
  ST.map((s) => [s.k, s.n]),
) as Record<StatusKey, string>;

export const PRI_C: Record<number, string> = {
  1: '#EA4335',
  2: '#FBBC04',
  3: '#b0a3ff',
};

export const pad = (n: number): string => String(n).padStart(2, '0');

export const ymd = (d: Date): string =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export const parseDate = (s: string): Date => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
};

export const addDays = (s: string, n: number): string => {
  const d = parseDate(s);
  d.setDate(d.getDate() + n);
  return ymd(d);
};

export const diffDays = (a: string, b: string): number =>
  Math.round((parseDate(a).getTime() - parseDate(b).getTime()) / 864e5);

export const uid = (): string =>
  Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

export const formatDate = (
  s: string,
  o?: Intl.DateTimeFormatOptions,
): string =>
  parseDate(s).toLocaleDateString('en-IN', o || { weekday: 'short', day: 'numeric', month: 'short' });

export const formatHours = (m: number): string =>
  m >= 60 ? `${Math.round(m / 6) / 10} h` : `${m} min`;

export const formatTime12 = (v?: string): string => {
  const m = /^(\d{1,2}):(\d{2})$/.exec(v || '');
  if (!m) return '';
  const h = +m[1];
  return `${h % 12 || 12}:${m[2]} ${h >= 12 ? 'PM' : 'AM'}`;
};

export const formatDateLabel = (iso: string, today: string): string =>
  iso
    ? formatDate(iso, {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        ...(iso.slice(0, 4) !== today.slice(0, 4) ? { year: 'numeric' } : {}),
      })
    : '';

export const isOpen = (t: Task): boolean => t.st !== 'done';

export const byPriority = (a: Task, b: Task): number =>
  a.pri - b.pri || (a.due || '9').localeCompare(b.due || '9');

export function getDueInfo(t: Task, today: string): { txt: string; cls: string } {
  if (!t.due) return { txt: 'No date', cls: '' };
  const n = diffDays(t.due, today);
  if (isOpen(t) && n < 0) return { txt: `${Math.abs(n)}d overdue`, cls: 'od' };
  if (n === 0) return { txt: 'Today', cls: '' };
  if (n === 1) return { txt: 'Tomorrow', cls: '' };
  if (n === -1) return { txt: 'Yesterday', cls: '' };
  return { txt: formatDate(t.due), cls: '' };
}

export function normalizeState(raw: DashboardState | null, embedded: DashboardState): DashboardState {
  let state: DashboardState | null = embedded;
  if (raw && raw.tasks && (!state || !state.tasks || (raw.ts || 0) > (state.ts || 0))) {
    state = raw;
  }
  const cloned: DashboardState = state
    ? JSON.parse(JSON.stringify(state))
    : freshState();
  cloned.tasks = (cloned.tasks || []).map((t) => {
    const normalized: Task = {
      ...t,
      cat: CAT[t.cat] ? t.cat : 'general',
      pri: normalizePriority(t.pri),
      est: normalizeEstimate(t.est),
    };
    const dayOff = getDayOffDueDate(normalized.due, normalized.st);
    return dayOff.moved ? { ...normalized, due: dayOff.due } : normalized;
  });
  cloned.focus = cloned.focus || {};
  cloned.routines = cloned.routines || [];
  cloned.applied = cloned.applied || [];
  if (embedded.inject && !cloned.applied.includes(embedded.inject.id)) {
    embedded.inject.tasks.forEach((task) => {
      if (!cloned.tasks.some((x) => x.id === task.id)) {
        cloned.tasks.push(task);
      }
    });
    cloned.applied.push(embedded.inject.id);
  }
  return cloned;
}

export function freshState(): DashboardState {
  return {
    ts: 1,
    notes: '',
    focus: {},
    tasks: [],
    routines: [
      { id: uid(), time: '10:00', t: 'Log Azure spend from Slack billing channel', on: '' },
      { id: uid(), time: '12:00', t: 'Delegation sheet update', on: '' },
      { id: uid(), time: '15:00', t: 'Delegation sheet update', on: '' },
      { id: uid(), time: '18:00', t: 'Delegation sheet update', on: '' },
      { id: uid(), time: '18:30', t: 'Send end-of-day summary', on: '' },
    ],
  };
}

export interface HeaderStats {
  progress: number;
  subtitle: string;
  kpis: { label: string; value: number; cls: string }[];
}

export function computeHeaderStats(tasks: Task[], today: string): HeaderStats {
  const dueToday = tasks.filter((t) => isOpen(t) && t.due === today);
  const over = tasks.filter((t) => isOpen(t) && t.due && t.due < today);
  const doing = tasks.filter((t) => t.st === 'doing');
  const doneToday = tasks.filter((t) => t.st === 'done' && t.doneAt === today);
  const todaySet = tasks.filter(
    (t) => isOpen(t) && ((t.due && t.due <= today) || t.st === 'doing'),
  );
  const planned = todaySet.reduce((a, t) => a + (+t.est || 0), 0);
  const total = todaySet.length + doneToday.length;
  const progress = total ? doneToday.length / total : 0;
  const subtitle = !tasks.length
    ? 'No tasks yet'
    : total === 0
      ? 'Nothing planned for today'
      : `${doneToday.length} of ${total} completed${planned ? ` · about ${formatHours(planned)} left` : ''}`;

  return {
    progress,
    subtitle,
    kpis: [
      { label: 'Due today', value: dueToday.length, cls: '' },
      { label: 'Overdue', value: over.length, cls: over.length ? 'hot' : '' },
      { label: 'In progress', value: doing.length, cls: '' },
      { label: 'Completed today', value: doneToday.length, cls: doneToday.length ? 'ok' : '' },
    ],
  };
}

export function getTodaySections(tasks: Task[], today: string) {
  const over = tasks.filter((t) => isOpen(t) && t.due && t.due < today).sort(byPriority);
  const todayOpen = tasks
    .filter(
      (t) => isOpen(t) && (t.due === today || (t.st === 'doing' && (!t.due || t.due > today))),
    )
    .sort(byPriority);
  const doneToday = tasks
    .filter((t) => t.st === 'done' && t.doneAt === today)
    .sort(byPriority);
  const upNextEnd = addDays(today, 3);
  const next = tasks
    .filter((t) => isOpen(t) && t.st !== 'doing' && t.due > today && t.due <= upNextEnd)
    .sort((a, b) => a.due.localeCompare(b.due) || a.pri - b.pri);

  return { over, todayOpen, doneToday, next };
}

export function getBoardColumns(tasks: Task[], today: string) {
  return ST.map((s) => {
    let arr = tasks.filter((t) => t.st === s.k);
    if (s.k === 'done') {
      arr = arr.filter((t) => t.doneAt && diffDays(today, t.doneAt) <= 6);
    }
    arr.sort(byPriority);
    return { status: s, tasks: arr };
  });
}

export function getWeekDays(today: string, weekOffset: number) {
  const dow = (parseDate(today).getDay() + 6) % 7;
  const mon = addDays(today, -dow + 7 * weekOffset);
  const days = Array.from({ length: 6 }, (_, i) => addDays(mon, i));
  const label = `${formatDate(days[0], { day: 'numeric', month: 'short' })} – ${formatDate(days[5], { day: 'numeric', month: 'short' })}`;
  return { days, label };
}

export function getFilteredTasks(tasks: Task[], ui: UIState): Task[] {
  const q = ui.q.trim().toLowerCase();
  return tasks
    .filter(
      (t) =>
        (!q || `${t.t} ${t.note} ${t.who}`.toLowerCase().includes(q)) &&
        (!ui.fc || t.cat === ui.fc) &&
        (!ui.fp || String(t.pri) === ui.fp) &&
        (ui.fs === 'all' || (ui.fs === 'open' ? isOpen(t) : t.st === ui.fs)),
    )
    .sort(
      (a, b) =>
        Number(a.st === 'done') - Number(b.st === 'done') ||
        (a.due || '9999').localeCompare(b.due || '9999') ||
        a.pri - b.pri,
    );
}

export function getInsightsData(state: DashboardState, today: string) {
  const ts = state.tasks;
  const op = ts.filter(isOpen);
  const byCat = CATS.map((c) => ({ ...c, v: op.filter((t) => t.cat === c.k).length })).sort(
    (a, b) => b.v - a.v,
  );
  const maxCat = Math.max(1, ...byCat.map((c) => c.v));
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
  const comp = days.map((d) => ts.filter((t) => t.st === 'done' && t.doneAt === d).length);
  const maxComp = Math.max(1, ...comp);
  const pr = ([1, 2, 3] as Priority[]).map((p) => op.filter((t) => t.pri === p).length);
  const prTotal = Math.max(1, pr[0] + pr[1] + pr[2]);
  const week7 = comp.reduce((a, b) => a + b, 0);
  const ontime = ts.filter((t) => t.st === 'done' && t.doneAt && diffDays(today, t.doneAt) <= 6 && t.due);
  const onTimePct = ontime.length
    ? Math.round((ontime.filter((t) => (t.doneAt as string) <= t.due).length / ontime.length) * 100)
    : null;
  const focusSum = days.reduce((a, d) => a + (state.focus[d] || 0), 0);

  return {
    byCat,
    maxCat,
    days,
    comp,
    maxComp,
    pr,
    prTotal,
    openCount: op.length,
    week7,
    onTimePct,
    focusSum,
  };
}

export function buildEndOfDaySummary(tasks: Task[], today: string): string {
  const fmtList = (arr: Task[]) =>
    arr.length
      ? arr
          .map(
            (t, i) =>
              `${i + 1}. ${t.t}${t.who && t.st === 'wait' ? ` (waiting on ${t.who})` : ''}`,
          )
          .join('\n')
      : '1. None';

  const done = tasks.filter((t) => t.st === 'done' && t.doneAt === today);
  const doing = tasks.filter((t) => t.st === 'doing');
  const wait = tasks.filter((t) => t.st === 'wait');
  const carry = tasks.filter((t) => t.st === 'todo' && t.due && t.due <= today).sort(byPriority);

  return `End of day update, ${formatDate(today, { weekday: 'long', day: 'numeric', month: 'long' })}\n\nDone (${done.length})\n${fmtList(done)}\n\nIn progress (${doing.length})\n${fmtList(doing)}\n\nWaiting on others (${wait.length})\n${fmtList(wait)}\n\nCarried to tomorrow (${carry.length})\n${fmtList(carry)}`;
}
