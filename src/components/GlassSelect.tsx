import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { placePopover } from '../utils/positioning';

export interface SelectOption {
  value: string;
  label: string;
  dot?: string;
}

interface GlassSelectProps {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  ariaLabel: string;
  className?: string;
  isPill?: boolean;
}

export function GlassSelect({
  id,
  value,
  onChange,
  options,
  ariaLabel,
  className = '',
}: GlassSelectProps) {
  const selectRef = useRef<HTMLSelectElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const openedAtRef = useRef(0);
  const [open, setOpen] = useState(false);

  const close = (returnFocus = false) => {
    setOpen(false);
    if (returnFocus && selectRef.current) {
      selectRef.current.focus({ preventScroll: true });
    }
  };

  useLayoutEffect(() => {
    if (!open || !menuRef.current || !selectRef.current) return;
    const r = selectRef.current.getBoundingClientRect();
    const desired = Math.max(r.width, 200);
    placePopover(menuRef.current, selectRef.current, desired, true);
    const active =
      menuRef.current.querySelector<HTMLButtonElement>('[aria-selected="true"]') ||
      menuRef.current.querySelector<HTMLButtonElement>('button');
    if (active) {
      active.focus({ preventScroll: true });
      active.scrollIntoView({ block: 'nearest' });
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;

    const onClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        menuRef.current?.contains(target) ||
        selectRef.current?.contains(target)
      ) {
        return;
      }
      close(false);
    };
    const onResize = () => close(false);
    const onScroll = (e: Event) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        close(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (!menuRef.current) return;
      const items = Array.from(menuRef.current.querySelectorAll<HTMLButtonElement>('button'));
      const i = items.indexOf(document.activeElement as HTMLButtonElement);
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        close(true);
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        items[Math.min(items.length - 1, i + 1)]?.focus();
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        items[Math.max(0, i - 1)]?.focus();
      } else if (e.key === 'Home') {
        e.preventDefault();
        items[0]?.focus();
      } else if (e.key === 'End') {
        e.preventDefault();
        items[items.length - 1]?.focus();
      } else if (e.key === 'Tab') {
        close(false);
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

  const handleMouseDown = (e: React.MouseEvent<HTMLSelectElement>) => {
    e.preventDefault();
  };

  const handleClick = (e: React.MouseEvent<HTMLSelectElement>) => {
    e.preventDefault();
    if (Date.now() - openedAtRef.current > 350 || !open) {
      openedAtRef.current = Date.now();
      setOpen((prev) => !prev);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLSelectElement>) => {
    if (['Enter', ' ', 'ArrowDown', 'ArrowUp'].includes(e.key)) {
      e.preventDefault();
      openedAtRef.current = Date.now();
      setOpen(true);
    }
  };

  return (
    <>
      <select
        ref={selectRef}
        id={id}
        value={value}
        aria-label={ariaLabel}
        aria-expanded={open ? 'true' : undefined}
        className={className}
        onChange={(e) => onChange(e.target.value)}
        onMouseDown={handleMouseDown}
        onClick={handleClick}
        onKeyDown={handleKeyDown}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      {open &&
        createPortal(
          <div
            ref={menuRef}
            className="dd"
            role="listbox"
            aria-label={ariaLabel || 'Options'}
          >
            {options.map((o, i) => (
              <button
                key={o.value}
                type="button"
                role="option"
                tabIndex={-1}
                style={{ '--i': i } as React.CSSProperties}
                data-v={o.value}
                aria-selected={o.value === value}
                onClick={() => {
                  close(true);
                  if (o.value !== value) onChange(o.value);
                }}
              >
                {o.dot && <i style={{ '--c': o.dot } as React.CSSProperties} />}
                <span>{o.label}</span>
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 14 14"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M2.5 7.5l3 3 6-7" />
                </svg>
              </button>
            ))}
          </div>,
          document.body,
        )}
    </>
  );
}
