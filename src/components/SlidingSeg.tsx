import React, { useEffect, useLayoutEffect, useRef } from 'react';

interface SegOption<T extends string | number> {
  value: T;
  label: string;
}

interface SlidingSegProps<T extends string | number> {
  id?: string;
  options: SegOption<T>[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
  role?: 'tablist' | 'radiogroup' | 'group';
  itemRole?: 'tab' | 'radio';
  className?: string;
}

export function SlidingSeg<T extends string | number>({
  id,
  options,
  value,
  onChange,
  ariaLabel,
  role = 'group',
  itemRole,
  className = 'seg sl',
}: SlidingSegProps<T>) {
  const segRef = useRef<HTMLDivElement | null>(null);
  const thumbRef = useRef<HTMLElement | null>(null);
  const initializedRef = useRef(false);

  const positionThumb = (instant = false) => {
    const seg = segRef.current;
    const th = thumbRef.current;
    if (!seg || !th) return;
    const active = seg.querySelector<HTMLButtonElement>(
      itemRole === 'tab' ? '[aria-selected="true"]' : '[aria-pressed="true"]',
    );
    if (!active || !active.offsetWidth) {
      th.style.opacity = '0';
      return;
    }
    if (instant) {
      th.style.transition = 'none';
    }
    th.style.opacity = '1';
    th.style.width = `${active.offsetWidth}px`;
    th.style.transform = `translateX(${active.offsetLeft}px)`;
    if (instant) {
      void th.offsetWidth;
      th.style.transition = '';
    }
  };

  useLayoutEffect(() => {
    positionThumb(!initializedRef.current);
    initializedRef.current = true;
  }, [value, options.length]);

  useEffect(() => {
    const onResize = () => positionThumb(true);
    window.addEventListener('resize', onResize);
    if (document.fonts?.ready) {
      document.fonts.ready.then(() => positionThumb(true));
    }
    return () => window.removeEventListener('resize', onResize);
  }, []);

  return (
    <div ref={segRef} id={id} className={className} role={role} aria-label={ariaLabel}>
      <i ref={thumbRef} className="thumb" aria-hidden="true" />
      {options.map((opt) => {
        const active = opt.value === value;
        const attrs =
          itemRole === 'tab'
            ? { 'aria-selected': active }
            : itemRole === 'radio'
              ? { 'aria-pressed': active, 'aria-checked': active }
              : { 'aria-pressed': active };
        return (
          <button
            key={String(opt.value)}
            type="button"
            role={itemRole}
            {...attrs}
            onClick={() => onChange(opt.value)}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
