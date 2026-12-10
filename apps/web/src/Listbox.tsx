import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import './listbox.css';

/**
 * Dropdown to pick one value: a custom listbox rather than a native <select>, whose menu cannot be styled.
 *
 * Keyboard: arrows / Enter / Space open it; then arrows, Home, End move, Enter / Space pick, Escape / Tab close. The
 * menu is positioned against the window (fixed), so a scrolling container like a table cannot cut it off: below the
 * button, or above when there is no room; it closes when the page scrolls.
 */
export function Listbox<T extends string>({
  value,
  options,
  onChange,
  label,
  renderValue,
  renderOption,
  optionLang,
  align = 'start',
  disabled = false,
  triggerClassName,
}: {
  value: T;
  options: readonly T[];
  onChange: (value: T) => void;
  /** Accessible name: of the list, and before the value on the button ("Language English"). */
  label: string;
  /** What the button shows. */
  renderValue: (value: T) => ReactNode;
  /** What an option shows. */
  renderOption: (value: T) => ReactNode;
  /** Language of an option's text, when it differs from the page's (language names). */
  optionLang?: (value: T) => string;
  /** Which edge of the button the menu lines up with. */
  align?: 'start' | 'end';
  disabled?: boolean;
  triggerClassName?: string;
}) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [position, setPosition] = useState<{ top: number; left: number; minWidth: number } | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const id = useId();

  const show = (index = Math.max(options.indexOf(value), 0)) => {
    setActive(index);
    setPosition(null);
    setOpen(true);
  };
  const close = (refocus: boolean) => {
    setOpen(false);
    if (refocus) buttonRef.current?.focus();
  };
  const pick = (option: T) => {
    if (option !== value) onChange(option);
    close(true);
  };

  // Place the menu once it is rendered (its size is known then): below the button, or above when it does not fit.
  useLayoutEffect(() => {
    if (!open || !buttonRef.current || !listRef.current) return;
    const button = buttonRef.current.getBoundingClientRect();
    const menu = listRef.current.getBoundingClientRect();
    const gap = 8;
    // At least as wide as the button (a fixed element's percentages refer to the window, not the button).
    const width = Math.max(menu.width, button.width);
    const below = button.bottom + gap + menu.height <= window.innerHeight || button.top - gap - menu.height < 0;
    const left = align === 'end' ? button.right - width : button.left;
    setPosition({
      top: below ? button.bottom + gap : button.top - gap - menu.height,
      left: Math.max(gap, Math.min(left, window.innerWidth - width - gap)),
      minWidth: button.width,
    });
  }, [open, align]);

  // Focus the list once open; close on a click outside, or when the page scrolls or resizes (the menu would drift).
  useEffect(() => {
    if (!open) return;
    listRef.current?.focus();
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onMove = (event: Event) => {
      if (!(event.target instanceof Node && listRef.current?.contains(event.target))) setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('scroll', onMove, true);
    window.addEventListener('resize', onMove);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('scroll', onMove, true);
      window.removeEventListener('resize', onMove);
    };
  }, [open]);

  const onButtonKeyDown = (event: KeyboardEvent) => {
    if (['ArrowDown', 'ArrowUp'].includes(event.key)) {
      event.preventDefault();
      show();
    }
  };

  const onListKeyDown = (event: KeyboardEvent) => {
    const last = options.length - 1;
    const moves: Record<string, number> = {
      ArrowDown: Math.min(active + 1, last),
      ArrowUp: Math.max(active - 1, 0),
      Home: 0,
      End: last,
    };
    if (event.key in moves) {
      event.preventDefault();
      setActive(moves[event.key] ?? active);
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      const option = options[active];
      if (option !== undefined) pick(option);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      // Inside a modal, Escape closes this menu only.
      event.stopPropagation();
      close(true);
    } else if (event.key === 'Tab') {
      close(false);
    }
  };

  return (
    <div ref={rootRef} className="listbox">
      <button
        ref={buttonRef}
        type="button"
        className={triggerClassName ? `listbox-trigger ${triggerClassName}` : 'listbox-trigger'}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={`${id}-list`}
        disabled={disabled}
        onClick={() => {
          if (open) close(false);
          else show();
        }}
        onKeyDown={onButtonKeyDown}
      >
        <span className="sr-only">{label}</span>{' '}
        {renderValue(value)}
        <svg className="listbox-chevron" width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
          <path d="M3 4.5 6 7.5 9 4.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {open && (
        <ul
          ref={listRef}
          id={`${id}-list`}
          className="listbox-menu"
          role="listbox"
          tabIndex={-1}
          aria-label={label}
          aria-activedescendant={`${id}-${String(active)}`}
          // Hidden until placed, so it never flashes at the wrong spot.
          style={position ?? { visibility: 'hidden' }}
          onKeyDown={onListKeyDown}
        >
          {options.map((option, index) => (
            <li
              key={option}
              id={`${id}-${String(index)}`}
              role="option"
              lang={optionLang?.(option)}
              aria-selected={option === value}
              data-active={index === active || undefined}
              onPointerEnter={() => {
                setActive(index);
              }}
              onClick={() => {
                pick(option);
              }}
            >
              {renderOption(option)}
              <svg className="listbox-check" width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
                <path d="M3 7.5 5.75 10 11 4" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
