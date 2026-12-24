import React, { useEffect, useRef } from 'react';
import type { Task } from '../../types/dashboard';
import {
  byPriority,
  formatDate,
  formatHours,
  getWeekDays,
  isChristmas,
  isNewYearsDay,
  isOpen,
  parseDate,
  STN,
} from '../../utils/dashboardLogic';

interface WeekViewProps {
  tasks: Task[];
  today: string;
  weekOffset: number;
  onChangeWeek: (delta: number | 'reset') => void;
  onMoveDay: (id: string, day: string) => void;
  onEdit: (id: string) => void;
}

interface DragState {
  el: HTMLElement;
  id: string;
  x0: number;
  y0: number;
  x: number;
  y: number;
  dx: number;
  dy: number;
  on: boolean;
  touch: boolean;
  pid: number;
  timer?: number;
  iv?: number;
  ghost?: HTMLElement;
  sc: HTMLElement | null;
  sx: number;
}

export function WeekView({
  tasks,
  today,
  weekOffset,
  onChangeWeek,
  onMoveDay,
  onEdit,
}: WeekViewProps) {
  const dragRef = useRef<DragState | null>(null);
  const blockClickRef = useRef(false);
  const onMoveDayRef = useRef(onMoveDay);
  onMoveDayRef.current = onMoveDay;

  useEffect(() => {
    const dayAt = (x: number, y: number): HTMLElement | null => {
      const el = document.elementFromPoint(x, y);
      return el?.closest?.('.day[data-day]') as HTMLElement | null;
    };

    const move = () => {
      const wd = dragRef.current;
      if (!wd || !wd.ghost) return;
      wd.ghost.style.left = `${wd.x - wd.dx}px`;
      wd.ghost.style.top = `${wd.y - wd.dy}px`;
      const day = dayAt(wd.x, wd.y);
      document.querySelectorAll('.day.over').forEach((d) => {
        if (d !== day) d.classList.remove('over');
      });
      if (day) day.classList.add('over');
      const sc = (day?.closest('.scroll') as HTMLElement | null) || null;
      wd.sc = sc;
      if (sc) {
        const b = sc.getBoundingClientRect();
        wd.sx = wd.x < b.left + 48 ? -14 : wd.x > b.right - 48 ? 14 : 0;
      } else {
        wd.sx = 0;
      }
    };

    const start = () => {
      const wd = dragRef.current;
      if (!wd || wd.on) return;
      wd.on = true;
      const r = wd.el.getBoundingClientRect();
      const g = wd.el.cloneNode(true) as HTMLElement;
      g.classList.add('drag-ghost');
      g.style.width = `${r.width}px`;
      document.body.appendChild(g);
      wd.ghost = g;
      wd.dx = wd.x0 - r.left;
      wd.dy = wd.y0 - r.top;
      wd.el.classList.add('dragging');
      document.body.classList.add('wd-active');
      wd.iv = window.setInterval(() => {
        const cur = dragRef.current;
        if (cur?.sc && cur.sx) {
          cur.sc.scrollLeft += cur.sx;
          move();
        }
      }, 16);
      move();
    };

    const end = (drop: boolean) => {
      const wd = dragRef.current;
      if (!wd) return;
      window.clearTimeout(wd.timer);
      window.clearInterval(wd.iv);
      dragRef.current = null;
      if (!wd.on) return;
      wd.ghost?.remove();
      wd.el.classList.remove('dragging');
      document.querySelectorAll('.day.over').forEach((d) => d.classList.remove('over'));
      document.body.classList.remove('wd-active');
      blockClickRef.current = true;
      window.setTimeout(() => {
        blockClickRef.current = false;
      }, 80);
      if (drop) {
        const day = dayAt(wd.x, wd.y);
        const newDay = day?.dataset.day;
        if (newDay) onMoveDayRef.current(wd.id, newDay);
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      const m = target?.closest?.('.mini[data-id]') as HTMLElement | null;
      if (!m || (e.pointerType === 'mouse' && e.button !== 0)) return;
      const wd: DragState = {
        el: m,
        id: m.dataset.id || '',
        x0: e.clientX,
        y0: e.clientY,
        x: e.clientX,
        y: e.clientY,
        dx: 0,
        dy: 0,
        on: false,
        touch: e.pointerType !== 'mouse',
        pid: e.pointerId,
        sc: null,
        sx: 0,
      };
      dragRef.current = wd;
      if (wd.touch) wd.timer = window.setTimeout(start, 260);
    };

    const onPointerMove = (e: PointerEvent) => {
      const wd = dragRef.current;
      if (!wd || e.pointerId !== wd.pid) return;
      wd.x = e.clientX;
      wd.y = e.clientY;
      if (!wd.on) {
        const moved = Math.hypot(wd.x - wd.x0, wd.y - wd.y0);
        if (wd.touch) {
          if (moved > 10) {
            window.clearTimeout(wd.timer);
            dragRef.current = null;
          }
        } else if (moved > 5) {
          start();
        }
        return;
      }
      move();
    };

    const onPointerUp = (e: PointerEvent) => {
      const wd = dragRef.current;
      if (wd && e.pointerId === wd.pid) {
        wd.x = e.clientX;
        wd.y = e.clientY;
        end(true);
      }
    };

    const onPointerCancel = (e: PointerEvent) => {
      const wd = dragRef.current;
      if (wd && e.pointerId === wd.pid) end(false);
    };

    const onTouchMove = (e: TouchEvent) => {
      if (dragRef.current?.on) e.preventDefault();
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && dragRef.current?.on) end(false);
    };

    const onClickCapture = (e: MouseEvent) => {
      if (blockClickRef.current) {
        e.stopPropagation();
        e.preventDefault();
      }
    };

    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('pointermove', onPointerMove);
    document.addEventListener('pointerup', onPointerUp);
    document.addEventListener('pointercancel', onPointerCancel);
    document.addEventListener('touchmove', onTouchMove, { passive: false });
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('click', onClickCapture, true);
    return () => {
      end(false);
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('pointerup', onPointerUp);
      document.removeEventListener('pointercancel', onPointerCancel);
      document.removeEventListener('touchmove', onTouchMove);
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('click', onClickCapture, true);
    };
  }, []);

  const { days, label } = getWeekDays(today, weekOffset);

  return (
    <>
      <div className="wkbar">
        <button
          type="button"
          className="btn"
          aria-label="Previous week"
          onClick={() => onChangeWeek(-1)}
        >
          ‹
        </button>
        <button type="button" className="btn" onClick={() => onChangeWeek('reset')}>
          This week
        </button>
        <button
          type="button"
          className="btn"
          aria-label="Next week"
          onClick={() => onChangeWeek(1)}
        >
          ›
        </button>
        <h2>{label}</h2>
      </div>

      <div className="scroll">
        <div className="week">
          {days.map((d) => {
            const dayTasks = tasks
              .filter((t) => t.due === d)
              .sort(
                (a, b) =>
                  Number(a.st === 'done') - Number(b.st === 'done') || byPriority(a, b),
              );
            const openTasks = dayTasks.filter(isOpen);
            const mins = openTasks.reduce((sum, t) => sum + (+t.est || 0), 0);

            const isXmasDay = isChristmas(d);
            const isNYDay = isNewYearsDay(d);

            return (
              <div
                key={d}
                className={`day${d === today ? ' now' : ''}${isXmasDay ? ' xmas' : ''}${isNYDay ? ' ny' : ''}`}
                data-day={d}
              >
                <h3>
                  {formatDate(d, { weekday: 'short' })}
                  <b>{parseDate(d).getDate()}</b>
                  <small>
                    {isNYDay
                      ? 'Day off'
                      : `${openTasks.length} open${mins ? ` · ${formatHours(mins)}` : ''}`}
                  </small>
                </h3>
                {isNYDay && (
                  <>
                    <i className="nypic" aria-hidden="true" />
                    <p className="nytx">Happy New Year</p>
                    <p className="nyno">No tasks</p>
                  </>
                )}
                {isXmasDay && (
                  <>
                    <i className="xpic" aria-hidden="true" />
                    <p className="xm">
                      <span>Merry</span>
                      <span>Christmas</span>
                    </p>
                  </>
                )}
                {dayTasks.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    className={`mini${t.st === 'done' ? ' done' : ''}`}
                    data-id={t.id}
                    onClick={() => onEdit(t.id)}
                  >
                    <span className="mt">{t.t}</span>
                    <i>
                      P{t.pri} · {STN[t.st]}
                    </i>
                  </button>
                ))}
              </div>
            );
          })}
        </div>
      </div>
      <p className="note" style={{ marginTop: 12 }}>
        Drag a task onto another day to change its due date. On a phone, press and hold first. Tap a
        task to edit it.
      </p>
    </>
  );
}
