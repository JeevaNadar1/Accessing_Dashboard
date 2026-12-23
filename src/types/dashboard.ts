export type CategoryKey = 'general' | 'fluid' | 'indoeuro' | 'alps';
export type StatusKey = 'todo' | 'doing' | 'wait' | 'done';
export type Priority = 1 | 2 | 3;
export type TabKey = 'today' | 'board' | 'week' | 'all' | 'insights';

export interface CategoryMeta {
  k: CategoryKey;
  n: string;
  c: string;
}

export interface StatusMeta {
  k: StatusKey;
  n: string;
  c: string;
}

export interface Task {
  id: string;
  t: string;
  cat: CategoryKey;
  pri: Priority;
  due: string;
  est: number;
  st: StatusKey;
  who: string;
  note: string;
  doneAt: string | null;
}

export interface Routine {
  id: string;
  time: string;
  t: string;
  on: string;
}

export interface InjectPayload {
  id: string;
  tasks: Task[];
}

export interface DashboardState {
  ts: number;
  notes: string;
  focus: Record<string, number>;
  tasks: Task[];
  routines: Routine[];
  applied?: string[];
  synced?: string[];
  inject?: InjectPayload;
  [key: string]: unknown;
}

export interface UIState {
  tab: TabKey;
  q: string;
  fc: string;
  fp: string;
  fs: string;
  wk: number;
}

export interface TimerState {
  mins: number;
  end: number | null;
  left: number;
}
