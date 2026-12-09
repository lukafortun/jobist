import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { LOCALE_NAMES, LOCALES, useI18n, type Locale } from './i18n';
import './language-select.css';

/**
 * Picks the interface language; the choice is saved and applied to every open tab.
 *
 * A custom listbox rather than a native <select>, whose menu cannot be styled. Keyboard: arrows / Enter / Space open
 * it; then arrows, Home, End move, Enter / Space pick, Escape / Tab close. `placement` is the side the menu opens on.
 */
export function LanguageSelect({ placement = 'top' }: { placement?: 'top' | 'bottom' }) {
  const { locale, setLocale, t } = useI18n();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const id = useId();

  const show = (index = LOCALES.indexOf(locale)) => {
    setActive(index);
    setOpen(true);
  };
  const close = (refocus: boolean) => {
    setOpen(false);
    if (refocus) buttonRef.current?.focus();
  };
  const pick = (code: Locale) => {
    setLocale(code);
    close(true);
  };

  // Focus the list once open, and close on a click outside.
  useEffect(() => {
    if (!open) return;
    listRef.current?.focus();
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
    };
  }, [open]);

  const onButtonKeyDown = (event: KeyboardEvent) => {
    if (['ArrowDown', 'ArrowUp'].includes(event.key)) {
      event.preventDefault();
      show();
    }
  };

  const onListKeyDown = (event: KeyboardEvent) => {
    const last = LOCALES.length - 1;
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
      const code = LOCALES[active];
      if (code) pick(code);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      close(true);
    } else if (event.key === 'Tab') {
      close(false);
    }
  };

  return (
    <div ref={rootRef} className={`language-select language-select-${placement}`}>
      <button
        ref={buttonRef}
        type="button"
        className="language-select-trigger"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={`${id}-list`}
        onClick={() => {
          if (open) close(false);
          else show();
        }}
        onKeyDown={onButtonKeyDown}
      >
        <span className="language-select-label">{t('common.language')}</span>{' '}
        <span lang={locale}>{LOCALE_NAMES[locale]}</span>
        <svg className="language-select-chevron" width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
          <path d="M3 4.5 6 7.5 9 4.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {open && (
        <ul
          ref={listRef}
          id={`${id}-list`}
          className="language-select-menu"
          role="listbox"
          tabIndex={-1}
          aria-label={t('common.language')}
          aria-activedescendant={`${id}-${String(active)}`}
          onKeyDown={onListKeyDown}
        >
          {LOCALES.map((code, index) => (
            <li
              key={code}
              id={`${id}-${String(index)}`}
              role="option"
              lang={code}
              aria-selected={code === locale}
              data-active={index === active || undefined}
              onPointerEnter={() => {
                setActive(index);
              }}
              onClick={() => {
                pick(code);
              }}
            >
              {LOCALE_NAMES[code]}
              <svg className="language-select-check" width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
                <path d="M3 7.5 5.75 10 11 4" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
