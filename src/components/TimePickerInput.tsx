import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { formatTime12, pad } from '../utils/dashboardLogic';
import { placePopover } from '../utils/positioning';

interface TimePickerInputProps {
  id?: string;
  value: string;
  onChange: (hhmm: string) => void;
  ariaLabel: string;
}

const toVal = (h12: number, m: number, p: 'AM' | 'PM') =>
  `${pad((h12 % 12) + (p === 'PM' ? 12 : 0))}:${pad(m)}`;

export function TimePickerInput({ id, value, onChange, ariaLabel }: TimePickerInputProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const tpRef = useRef<HTMLDivElement | null>(null);
  const [open, setOpen] = useState(false);
  const [tH, setTH] = useState(9);
  const [tM, setTM] = useState(30);
  const [tP, setTP] = useState<'AM' | 'PM'>('AM');
  const [mins, setMins] = useState<number[]>([]);

  const openPicker = () => {
    const match = /^(\d{1,2}):(\d{2})$/.exec(value || '09:30') || ['', '9', '30'];
    const h24 = +match[1];
    const m = +match[2];
    setTH(h24 % 12 || 12);
    setTP(h24 >= 12 ? 'PM' : 'AM');
    setTM(m);
    setMins(
      Array.from(new Set([...Array(12).keys()].map((i) => i * 5).concat([m]))).sort(
        (a, b) => a - b,
      ),
    );
    setOpen(true);
  };

  const closePicker = (returnFocus = false) => {
    setOpen(false);
    if (returnFocus && inputRef.current) {
      inputRef.current.focus({ preventScroll: true });
    }
  };

  const scrollSelected = () => {
    if (!tpRef.current) return;
    tpRef.current.querySelectorAll<HTMLDivElement>('.tp-c').forEach((col) => {
      const active = col.querySelector<HTMLButtonElement>('.tpi.on');
      if (active && !col.classList.contains('p')) {
        col.scrollTop = active.offsetTop - col.clientHeight / 2 + active.offsetHeight / 2;
      }
    });
  };

  useLayoutEffect(() => {
    if (!open || !tpRef.current || !inputRef.current) return;
    placePopover(tpRef.current, inputRef.current, Math.min(300, window.innerWidth - 16));
    scrollSelected();
    tpRef.current.querySelector<HTMLButtonElement>('.tpi.on')?.focus({ preventScroll: true });
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (tpRef.current?.contains(target) || inputRef.current?.contains(target)) return;
      closePicker(false);
    };
    const onResize = () => closePicker(false);
    const onScroll = (e: Event) => {
      if (tpRef.current && !tpRef.current.contains(e.target as Node)) closePicker(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (!tpRef.current) return;
      const k = e.key;
      if (k === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        closePicker(true);
      } else if (k === 'Tab') {
        closePicker(false);
      } else {
        const a = document.activeElement as HTMLElement | null;
        if (a?.classList.contains('tpi') && a.parentElement) {
          const items = Array.from(a.parentElement.querySelectorAll<HTMLButtonElement>('.tpi'));
          const i = items.indexOf(a as HTMLButtonElement);
          if (k === 'ArrowDown' || k === 'ArrowUp') {
            e.preventDefault();
            const next =
              items[Math.max(0, Math.min(items.length - 1, i + (k === 'ArrowDown' ? 1 : -1)))];
            next?.focus({ preventScroll: true });
            next?.scrollIntoView({ block: 'nearest' });
            next?.click();
          } else if (k === 'ArrowLeft' || k === 'ArrowRight') {
            e.preventDefault();
            const cols = Array.from(tpRef.current.querySelectorAll<HTMLDivElement>('.tp-c'));
            const ci = cols.indexOf(a.parentElement as HTMLDivElement);
            const nc = cols[ci + (k === 'ArrowRight' ? 1 : -1)];
            nc?.querySelector<HTMLButtonElement>('.tpi.on')?.focus({ preventScroll: true });
          }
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
  }, [open]);

  const selectHour = (h: number) => {
    setTH(h);
    onChange(toVal(h, tM, tP));
  };
  const selectMin = (m: number) => {
    setTM(m);
    onChange(toVal(tH, m, tP));
  };
  const selectPeriod = (p: 'AM' | 'PM') => {
    setTP(p);
    onChange(toVal(tH, tM, p));
  };
  const pickNow = () => {
    const n = new Date();
    let h = n.getHours();
    let m = Math.round(n.getMinutes() / 5) * 5;
    if (m === 60) {
      m = 0;
      h = (h + 1) % 24;
    }
    const nh = h % 12 || 12;
    const np: 'AM' | 'PM' = h >= 12 ? 'PM' : 'AM';
    setTH(nh);
    setTP(np);
    setTM(m);
    onChange(toVal(nh, m, np));
    requestAnimationFrame(scrollSelected);
  };

  return (
    <>
      <input
        ref={inputRef}
        id={id}
        className="tm"
        type="text"
        readOnly
        value={formatTime12(value)}
        aria-label={ariaLabel}
        aria-haspopup="dialog"
        aria-expanded={open ? 'true' : undefined}
        onClick={(e) => {
          e.preventDefault();
          if (open) closePicker(true);
          else openPicker();
        }}
        onKeyDown={(e) => {
          if (['Enter', ' ', 'ArrowDown'].includes(e.key)) {
            e.preventDefault();
            openPicker();
          }
        }}
      />
      {open &&
        createPortal(
          <div ref={tpRef} className="tp" role="dialog" aria-label="Choose time">
            <div className="tp-r" aria-live="polite">
              {formatTime12(toVal(tH, tM, tP))}
            </div>
            <div className="tp-g">
              <div className="tp-c" role="listbox" aria-label="Hour">
                {Array.from({ length: 12 }, (_, i) => i + 1).map((h) => (
                  <button
                    key={h}
                    type="button"
                    role="option"
                    className={`tpi${h === tH ? ' on' : ''}`}
                    aria-selected={h === tH}
                    tabIndex={-1}
                    onClick={() => selectHour(h)}
                  >
                    {h}
                  </button>
                ))}
              </div>
              <div className="tp-c" role="listbox" aria-label="Minute">
                {mins.map((m) => (
                  <button
                    key={m}
                    type="button"
                    role="option"
                    className={`tpi${m === tM ? ' on' : ''}`}
                    aria-selected={m === tM}
                    tabIndex={-1}
                    onClick={() => selectMin(m)}
                  >
                    {pad(m)}
                  </button>
                ))}
              </div>
              <div className="tp-c p" role="listbox" aria-label="Period">
                {(['AM', 'PM'] as const).map((p) => (
                  <button
                    key={p}
                    type="button"
                    role="option"
                    className={`tpi${p === tP ? ' on' : ''}`}
                    aria-selected={p === tP}
                    tabIndex={-1}
                    onClick={() => selectPeriod(p)}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>
            <div className="tp-f">
              <button type="button" onClick={pickNow}>
                Now
              </button>
              <button type="button" className="ok" onClick={() => closePicker(true)}>
                Done
              </button>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
