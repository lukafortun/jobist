import { today } from '@jobist/client';
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { flushSync } from 'react-dom';
import { useI18n } from '../../i18n';
import { Icon } from '../components/Icon';
import { addDays, addMonths, formatDate, monthDays, weekday } from './date';

interface Props {
  id: string;
  /** `YYYY-MM-DD`, or empty. */
  value: string;
  /** Gets the day picked, or nothing when it is cleared. */
  onPick: (date: string) => void;
  onClose: () => void;
}

/** Days each key moves by. */
const STEPS: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };

const focusCurrent = (calendar: HTMLElement | null) => {
  calendar?.querySelector<HTMLElement>('.calendar-day[tabindex="0"]')?.focus();
};

/**
 * Picks a day up to today. Drawn in the popup, as Firefox opens the calendar of `<input type="date">` behind
 * the popups of extensions.
 */
export function Calendar({ id, value, onPick, onClose }: Props) {
  const { t, locale } = useI18n();
  const max = today();
  /** The day the keyboard is on: its month is the one shown. */
  const [current, setCurrent] = useState(value || max);
  const element = useRef<HTMLDivElement>(null);
  useEffect(() => {
    focusCurrent(element.current);
    // The popup may open near its bottom edge.
    element.current?.scrollIntoView({ block: 'nearest' });
  }, []);
  const move = (date: string) => {
    setCurrent(date > max ? max : date);
  };

  const days = monthDays(current);
  const weekStart = locale === 'en' ? 0 : 1;
  const firstColumn = ((weekday(`${current.slice(0, 7)}-01`) - weekStart + 7) % 7) + 1;

  const onGridKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = STEPS[event.key];
    if (step === undefined) return;
    event.preventDefault();
    flushSync(() => {
      move(addDays(current, step));
    });
    focusCurrent(element.current);
  };

  return (
    <div
      ref={element}
      id={id}
      className="calendar"
      role="group"
      aria-label={t('save.appliedAt')}
      onKeyDown={(event) => {
        if (event.key !== 'Escape') return;
        // Otherwise the browser closes the whole popup.
        event.preventDefault();
        onClose();
      }}
    >
      <div className="calendar-header">
        <button
          type="button"
          className="btn-small"
          aria-label={t('calendar.previous')}
          onClick={() => {
            move(addMonths(current, -1));
          }}
        >
          <Icon name="left" />
        </button>
        <span aria-live="polite">{formatDate(current, locale, { month: 'long', year: 'numeric' })}</span>
        <button
          type="button"
          className="btn-small"
          aria-label={t('calendar.next')}
          disabled={current.slice(0, 7) >= max.slice(0, 7)}
          onClick={() => {
            move(addMonths(current, 1));
          }}
        >
          <Icon name="right" />
        </button>
      </div>
      <div className="calendar-grid" onKeyDown={onGridKey}>
        {Array.from({ length: 7 }, (_, i) => (
          // January 4, 1970 was a Sunday.
          <span key={i} className="calendar-weekday" aria-hidden>
            {formatDate(addDays('1970-01-04', weekStart + i), locale, { weekday: 'narrow' })}
          </span>
        ))}
        {days.map((day, i) => (
          <button
            key={day}
            type="button"
            className="calendar-day"
            style={i === 0 ? { gridColumnStart: firstColumn } : undefined}
            aria-label={formatDate(day, locale, { dateStyle: 'long' })}
            aria-pressed={day === value}
            aria-current={day === max ? 'date' : undefined}
            disabled={day > max}
            tabIndex={day === current ? 0 : -1}
            onClick={() => {
              onPick(day);
            }}
          >
            {i + 1}
          </button>
        ))}
      </div>
      <div className="calendar-footer">
        <button
          type="button"
          className="btn-small"
          onClick={() => {
            onPick(max);
          }}
        >
          {t('calendar.today')}
        </button>
        {value && (
          <button
            type="button"
            className="btn-small"
            onClick={() => {
              onPick('');
            }}
          >
            {t('calendar.clear')}
          </button>
        )}
      </div>
    </div>
  );
}
