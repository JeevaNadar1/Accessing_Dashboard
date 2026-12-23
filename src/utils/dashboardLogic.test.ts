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
import type { Task } from '../types/dashboard';

const TODAY = '2026-12-23';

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

test('computeHeaderStats and getTodaySections match initial seed data for 2026-12-23', () => {
  const stats = computeHeaderStats(INITIAL_STATE.tasks, TODAY);
  assert.equal(stats.kpis[0].label, 'Due today');
  assert.equal(stats.kpis[0].value, 4); // dr-1223-1, f-1221-1, f-1223-2, g-1223-3
  assert.equal(stats.kpis[1].value, 1); // s-261222-5 waiting on due 2026-12-22
  assert.equal(stats.kpis[2].value, 2); // dr-1223-1, dr-1226-1

  const sections = getTodaySections(INITIAL_STATE.tasks, TODAY);
  assert.equal(sections.over.length, 1);
  assert.equal(sections.todayOpen.length, 5); // 4 due today + dr-1226-1 doing
  assert.ok(sections.doneToday.length > 0);
  assert.ok(sections.next.length > 0);
});

test('getFilteredTasks applies search, category, priority, and status filters', () => {
  const res = getFilteredTasks(INITIAL_STATE.tasks, {
    tab: 'all',
    q: 'sprinto',
    fc: 'fluid',
    fp: '1',
    fs: 'open',
    wk: 0,
  });
  assert.ok(res.length >= 3);
  assert.ok(res.every((t) => t.cat === 'fluid' && t.pri === 1 && t.st !== 'done'));
});

test('board, week, insights, and summary generators produce valid structures', () => {
  const cols = getBoardColumns(INITIAL_STATE.tasks, TODAY);
  assert.equal(cols.length, 4);
  assert.deepEqual(
    cols.map((c) => c.status.k),
    ['todo', 'doing', 'wait', 'done'],
  );

  const week = getWeekDays(TODAY, 0);
  assert.equal(week.days.length, 6);
  assert.equal(week.days[0], '2026-12-21'); // Monday
  assert.equal(week.days[5], '2026-12-26'); // Saturday

  const insights = getInsightsData(INITIAL_STATE, TODAY);
  assert.equal(insights.days.length, 7);
  assert.equal(insights.byCat.length, 4);
  assert.ok(insights.week7 > 0);

  const summary = buildEndOfDaySummary(INITIAL_STATE.tasks, TODAY);
  assert.ok(summary.includes('End of day update'));
  assert.ok(summary.includes('In progress (2)'));
  assert.ok(summary.includes('Waiting on others (1)'));
});
