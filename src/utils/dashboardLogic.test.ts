import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addDays,
  buildEndOfDaySummary,
  computeHeaderStats,
  diffDays,
  formatHours,
  formatTime12,
  getBoardColumns,
  getDueInfo,
  getFilteredTasks,
  getInsightsData,
  getTodaySections,
  getWeekDays,
} from './dashboardLogic';
import { INITIAL_STATE } from '../data/initialState';
import type { DashboardState, Task } from '../types/dashboard';

const TODAY = '2026-12-23';

const SAMPLE_TASKS: Task[] = [
  {
    id: 't1',
    t: 'DR Sprinto follow-up',
    cat: 'fluid',
    pri: 1,
    due: TODAY,
    est: 45,
    st: 'doing',
    who: '',
    note: '',
    doneAt: null,
  },
  {
    id: 't2',
    t: 'Waiting item',
    cat: 'fluid',
    pri: 2,
    due: '2026-12-22',
    est: 30,
    st: 'wait',
    who: 'Rinkesh',
    note: '',
    doneAt: null,
  },
  {
    id: 't3',
    t: 'Completed item',
    cat: 'general',
    pri: 2,
    due: TODAY,
    est: 15,
    st: 'done',
    who: '',
    note: '',
    doneAt: TODAY,
  },
  {
    id: 't4',
    t: 'Tomorrow item',
    cat: 'indoeuro',
    pri: 3,
    due: '2026-12-24',
    est: 20,
    st: 'todo',
    who: '',
    note: '',
    doneAt: null,
  },
];

const SAMPLE_STATE: DashboardState = {
  ...INITIAL_STATE,
  tasks: SAMPLE_TASKS,
};

test('INITIAL_STATE starts with no tasks, no routines, and no inject payload', () => {
  assert.deepEqual(INITIAL_STATE.tasks, []);
  assert.deepEqual(INITIAL_STATE.routines, []);
  assert.equal(INITIAL_STATE.inject, undefined);
});

test('date math and formatters match expected output', () => {
  assert.equal(diffDays('2026-12-25', TODAY), 2);
  assert.equal(addDays(TODAY, -1), '2026-12-22');
  assert.equal(formatHours(45), '45 min');
  assert.equal(formatHours(90), '1.5 h');
  assert.equal(formatTime12('09:30'), '9:30 AM');
  assert.equal(formatTime12('15:00'), '3:00 PM');
  assert.equal(formatTime12('00:05'), '12:05 AM');
});

test('getDueInfo flags overdue open tasks and leaves completed tasks neutral', () => {
  const base: Task = {
    id: '1',
    t: 'Test',
    cat: 'general',
    pri: 2,
    due: '2026-12-21',
    est: 30,
    st: 'todo',
    who: '',
    note: '',
    doneAt: null,
  };
  assert.deepEqual(getDueInfo(base, TODAY), { txt: '2d overdue', cls: 'od' });
  assert.deepEqual(getDueInfo({ ...base, st: 'done', doneAt: '2026-12-23' }, TODAY), {
    txt: 'Mon, 21 Dec',
    cls: '',
  });
  assert.deepEqual(getDueInfo({ ...base, due: TODAY }, TODAY), { txt: 'Today', cls: '' });
  assert.deepEqual(getDueInfo({ ...base, due: '' }, TODAY), { txt: 'No date', cls: '' });
});

test('computeHeaderStats and getTodaySections handle empty and populated task lists', () => {
  const emptyStats = computeHeaderStats([], TODAY);
  assert.equal(emptyStats.subtitle, 'No tasks yet');
  assert.equal(emptyStats.kpis[0].value, 0);

  const stats = computeHeaderStats(SAMPLE_TASKS, TODAY);
  assert.equal(stats.kpis[0].value, 1); // due today open
  assert.equal(stats.kpis[1].value, 1); // overdue
  assert.equal(stats.kpis[2].value, 1); // doing
  assert.equal(stats.kpis[3].value, 1); // done today

  const sections = getTodaySections(SAMPLE_TASKS, TODAY);
  assert.equal(sections.over.length, 1);
  assert.equal(sections.todayOpen.length, 1);
  assert.equal(sections.doneToday.length, 1);
  assert.equal(sections.next.length, 1);
});

test('getFilteredTasks applies search, category, priority, and status filters', () => {
  const res = getFilteredTasks(SAMPLE_TASKS, {
    tab: 'all',
    q: 'sprinto',
    fc: 'fluid',
    fp: '1',
    fs: 'open',
    wk: 0,
  });
  assert.equal(res.length, 1);
  assert.equal(res[0].id, 't1');
});

test('board, week, insights, and summary generators produce valid structures', () => {
  const cols = getBoardColumns(SAMPLE_TASKS, TODAY);
  assert.equal(cols.length, 4);
  assert.deepEqual(
    cols.map((c) => c.status.k),
    ['todo', 'doing', 'wait', 'done'],
  );

  const week = getWeekDays(TODAY, 0);
  assert.equal(week.days.length, 6);
  assert.equal(week.days[0], '2026-12-21'); // Monday
  assert.equal(week.days[5], '2026-12-26'); // Saturday

  const insights = getInsightsData(SAMPLE_STATE, TODAY);
  assert.equal(insights.days.length, 7);
  assert.equal(insights.byCat.length, 4);
  assert.equal(insights.week7, 1);

  const summary = buildEndOfDaySummary(SAMPLE_TASKS, TODAY);
  assert.ok(summary.includes('End of day update'));
  assert.ok(summary.includes('In progress (1)'));
  assert.ok(summary.includes('Waiting on others (1)'));
});
