import type { DashboardState } from '../types/dashboard';

export const INITIAL_STATE: DashboardState = {
  ts: 1,
  notes: '',
  focus: {},
  tasks: [],
  applied: [],
  synced: [],
  routines: [],
};
