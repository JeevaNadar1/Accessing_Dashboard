import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  addDays,
  formatDate,
  formatDateLabel,
  pad,
  parseDate,
  ymd,
} from '../utils/dashboardLogic';
import { placePopover } from '../utils/positioning';

interface CalendarInputProps {
  id?: string;
  value: string;
  onChange: (iso: string) => void;
  today: string;
  placeholder?: string;
  ariaLabel?: string;
  className?: string;
}

const WEEK_LABELS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

export function CalendarInput({
  id,
  value,
  onChange,
  today,
  placeholder = 'No date',
  ariaLabel,
  className = 'dt',
}: CalendarInputProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const calRef = useRef<HTMLDivElement | null>(null);
  const [open, setOpen] = useState(false);
  const [cy, setCy] = useState(2026);
  const [cm, setCm] = useState(11);
  const [dir, setDir] = useState(0);

  const openCal = () => {
    const d = parseDate(value || today);
    setCy(d.getFullYear());
    setCm(d.getMonth());
    setDir(0);
    setOpen(true);
  };

  const closeCal = (returnFocus = false) => {
    setOpen(false);
    if (returnFocus && inputRef.current) {
      inputRef.current.focus({ preventScroll: true });
    }
  };

  useLayoutEffect(() => {
    if (!open || !calRef.current || !inputRef.current) return;
    placePopover(calRef.current, inputRef.current, Math.min(334, window.innerWidth - 16));
  }, [open, cy, cm]);

  useLayoutEffect(() => {
    if (!open || !calRef.current) return;
    const target = value || today;
    const btn =
      calRef.current.querySelector<HTMLButtonElement>(`.cd:not(.out)[data-d="${target}"]`) ||
      calRef.current.querySelector<HTMLButtonElement>('.cd:not(.out)');
    if (dir === 0 && btn) {
      btn.focus({ preventScroll: true });
    }
  }, [open, dir, today, value]);

  useEffect(() => {
    if (!open) return;
    const onClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (calRef.current?.contains(target) || inputRef.current?.contains(target)) return;
      closeCal(false);
    };
    const onResize = () => closeCal(false);
    const onScroll = (e: Event) => {
      if (calRef.current && !calRef.current.contains(e.target as Node)) closeCal(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (!calRef.current) return;
      const k = e.key;
      if (k === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        closeCal(true);
      } else if (k === 'Tab') {
        closeCal(false);
      } else if (k === 'PageUp' || k === 'PageDown') {
        e.preventDefault();
        stepMonth(k === 'PageUp' ? -1 : 1, false);
      } else {
        const mv: Record<string, number> = {
          ArrowLeft: -1,
          ArrowRight: 1,
          ArrowUp: -7,
          ArrowDown: 7,
        };
        if (k in mv) {
          e.preventDefault();
          const days = Array.from(calRef.current.querySelectorAll<HTMLButtonElement>('.cd'));
          let i = days.indexOf(document.activeElement as HTMLButtonElement);
          if (i < 0) {
            i = Math.max(
              0,
              days.findIndex(
                (x) => x.classList.contains('sel') || x.classList.contains('today'),
              ),
            );
          }
          days[Math.max(0, Math.min(41, i + mv[k]))]?.focus({ preventScroll: true });
        }
      }
    };

    document.addEventListener('click', onClickOutside, true);
    document.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('resize', onResize);
    window.addEventListener('scroll', onScroll, true);
    return () => {
      document.removeEventListener('click', onClickOutside, true);
      document.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('scroll', onScroll, true);
    };
  });

  const stepMonth = (delta: number, keepNavFocus: boolean) => {
    let nextM = cm + delta;
    let nextY = cy;
    if (nextM < 0) {
      nextM = 11;
      nextY -= 1;
    } else if (nextM > 11) {
      nextM = 0;
      nextY += 1;
    }
    setCy(nextY);
    setCm(nextM);
    setDir(delta);
    requestAnimationFrame(() => {
      if (!calRef.current) return;
      if (keepNavFocus) {
        calRef.current.querySelector<HTMLButtonElement>(`[data-c="${delta}"]`)?.focus({
          preventScroll: true,
        });
      } else {
        const first = `${nextY}-${pad(nextM + 1)}-01`;
        calRef.current
          .querySelector<HTMLButtonElement>(`.cd:not(.out)[data-d="${first}"]`)
          ?.focus({ preventScroll: true });
      }
    });
  };

  const pick = (iso: string) => {
    closeCal(true);
    onChange(iso);
  };

  const off = (new Date(cy, cm, 1).getDay() + 6) % 7;
  const cells = Array.from({ length: 42 }, (_, i) => {
    const d = new Date(cy, cm, 1 - off + i);
    const s = ymd(d);
    return {
      iso: s,
      day: d.getDate(),
      out: d.getMonth() !== cm,
      isToday: s === today,
      isSel: s === value,
    };
  });

  const monthLabel = new Date(cy, cm, 1).toLocaleDateString('en-IN', {
    month: 'long',
    year: 'numeric',
  });
  const nextMonday = addDays(today, (8 - parseDate(today).getDay()) % 7 || 7);

  return (
    <>
      <input
        ref={inputRef}
        id={id}
        className={className}
        type="text"
        readOnly
        value={formatDateLabel(value, today)}
        placeholder={placeholder}
        aria-label={ariaLabel}
        aria-haspopup="dialog"
        aria-expanded={open ? 'true' : undefined}
        onClick={(e) => {
          e.preventDefault();
          if (open) closeCal(true);
          else openCal();
        }}
        onKeyDown={(e) => {
          if (['Enter', ' ', 'ArrowDown'].includes(e.key)) {
            e.preventDefault();
            openCal();
          }
        }}
      />
      {open &&
        createPortal(
          <div ref={calRef} className="cal" role="dialog" aria-label="Choose date">
            <div className="cal-h">
              <button
                type="button"
                data-c="-1"
                aria-label="Previous month"
                onClick={() => stepMonth(-1, true)}
              >
                <svg
                  width="9"
                  height="14"
                  viewBox="0 0 9 14"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M7 1L1 7l6 6" />
                </svg>
              </button>
              <b aria-live="polite">{monthLabel}</b>
              <button
                type="button"
                data-c="1"
                aria-label="Next month"
                onClick={() => stepMonth(1, true)}
              >
                <svg
                  width="9"
                  height="14"
                  viewBox="0 0 9 14"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M2 1l6 6-6 6" />
                </svg>
              </button>
            </div>
            <div className="cal-w" aria-hidden="true">
              {WEEK_LABELS.map((x, idx) => (
                <span key={idx}>{x}</span>
              ))}
            </div>
            <div key={`${cy}-${cm}`} className={`cal-g${dir > 0 ? ' gn' : dir < 0 ? ' gp' : ''}`}>
              {cells.map((c) => (
                <button
                  key={c.iso}
                  type="button"
                  className={`cd${c.out ? ' out' : ''}${c.isToday ? ' today' : ''}${c.isSel ? ' sel' : ''}`}
                  data-d={c.iso}
                  tabIndex={-1}
                  aria-label={formatDate(c.iso, {
                    weekday: 'long',
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric',
                  })}
                  aria-pressed={c.isSel ? true : undefined}
                  onClick={() => pick(c.iso)}
                >
                  {c.day}
                </button>
              ))}
            </div>
            <div className="cal-f">
              <button type="button" onClick={() => pick(today)}>
                Today
              </button>
              <button type="button" onClick={() => pick(addDays(today, 1))}>
                Tomorrow
              </button>
              <button type="button" onClick={() => pick(nextMonday)}>
                Next Monday
              </button>
              {value && (
                <button type="button" className="clr" onClick={() => pick('')}>
                  Clear
                </button>
              )}
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
