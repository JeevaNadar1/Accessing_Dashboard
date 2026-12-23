import type { DashboardState } from '../types/dashboard';

export const INITIAL_STATE: DashboardState = {
  ts: 1,
  notes: '',
  focus: {},
  tasks: [],
  applied: [],
  synced: [],
  routines: [
    {
      id: 'rt-uptime-10am',
      time: '10:00',
      t: 'Check the uptime and overall health of the live bot (morning)',
      on: '2026-12-23',
    },
    {
      id: 'rt-delegation-1230',
      time: '12:30',
      t: 'Check the updates in the Abhinav sir delegation sheet',
      on: '2026-12-23',
    },
    {
      id: 'rt-uptime-7pm',
      time: '19:00',
      t: 'Check the uptime and overall health of the live bot (evening)',
      on: '',
    },
    {
      id: 'rt-abhinav-3pm',
      time: '15:00',
      t: 'Call Abhinav sir for the project status update, then send the actionable items in the respective groups',
      on: '2026-12-23',
    },
  ],
};
