import React from 'react';
import type { StatusKey, Task } from '../../types/dashboard';
import { getTodaySections, isNewYearsDay, isOpen } from '../../utils/dashboardLogic';
import { TaskRow } from '../TaskRow';

interface TodayViewProps {
  tasks: Task[];
  today: string;
  popId: string | null;
  newId: string | null;
  onToggle: (id: string) => void;
  onStatusChange: (id: string, status: StatusKey) => void;
  onEdit: (id: string) => void;
  onFocusAdd: () => void;
  onOpenAll: () => void;
}

export function TodayView({
  tasks,
  today,
  popId,
  newId,
  onToggle,
  onStatusChange,
  onEdit,
  onFocusAdd,
  onOpenAll,
}: TodayViewProps) {
  if (isNewYearsDay(today)) {
    const openCount = tasks.filter(isOpen).length;
    return (
      <div className="empty panel off">
        <b>No tasks today</b>
        <p>
          Enjoy the day off.
          {openCount
            ? ` ${openCount} open task${openCount === 1 ? ' is' : 's are'} waiting for you from Saturday, 2 January.`
            : ''}
        </p>
        {openCount > 0 && (
          <button type="button" className="btn" onClick={onOpenAll}>
            See open tasks
          </button>
        )}
      </div>
    );
  }

  if (!tasks.length) {
    return (
      <div className="empty panel">
        <b>No tasks yet</b>
        <p>Type in the bar at the top and press Return. Press N from anywhere to jump to it.</p>
        <button type="button" className="btn" onClick={onFocusAdd}>
          Add a task
        </button>
      </div>
    );
  }

  const { over, todayOpen, doneToday, next } = getTodaySections(tasks, today);
  const todayAll = todayOpen.concat(doneToday);

  const renderList = (arr: Task[], emptyMsg: string) =>
    arr.length ? (
      <ul className="list panel">
        {arr.map((t) => (
          <TaskRow
            key={t.id}
            task={t}
            today={today}
            isPop={t.id === popId}
            isEnter={t.id === newId}
            onToggle={onToggle}
            onStatusChange={onStatusChange}
            onEdit={onEdit}
          />
        ))}
      </ul>
    ) : (
      <div className="empty panel">
        <p>{emptyMsg}</p>
      </div>
    );

  return (
    <>
      {over.length > 0 && (
        <div className="sec">
          <h2>
            Overdue <small>{over.length}</small>
          </h2>
          {renderList(over, '')}
        </div>
      )}
      <div className="sec">
        <h2>
          Today{' '}
          <small>
            {todayOpen.length} open
            {doneToday.length ? ` · ${doneToday.length} completed` : ''}
          </small>
        </h2>
        {renderList(todayAll, 'Nothing due today.')}
      </div>
      {next.length > 0 && (
        <div className="sec">
          <h2>
            Up next <small>next 3 days</small>
          </h2>
          {renderList(next, '')}
        </div>
      )}
    </>
  );
}
