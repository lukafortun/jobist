import { X } from 'lucide-react';
import { useEffect, useEffectEvent, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { useI18n } from '../i18n';
import { openDialog } from './dialogHistory';

const FOCUSABLE = 'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])';

/**
 * Modal dialog: dimmed backdrop, title and close button. Escape, Back or a click outside closes it (unless `busy`), Tab stays
 * inside it, the page behind does not scroll, and focus goes back where it was when it closes.
 *
 * Opening focuses the element marked `data-autofocus`, or else the dialog. (Not React's autoFocus: in development,
 * StrictMode runs the effects twice, and the first cleanup would move focus back out.)
 */
export function Modal({
  title,
  subtitle,
  busy = false,
  level = 1,
  onClose,
  children,
}: {
  title: string;
  subtitle?: string;
  busy?: boolean;
  /** 2 when closing it returns to another dialog (see dialogHistory.ts). */
  level?: number;
  onClose: () => void;
  children: ReactNode;
}) {
  const { t } = useI18n();
  const id = useId();
  const dialog = useRef<HTMLDivElement>(null);
  // Where focus was before opening, read at the first render, before the dialog takes it.
  const [previousFocus] = useState(() => (document.activeElement instanceof HTMLElement ? document.activeElement : null));

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    (dialog.current?.querySelector<HTMLElement>('[data-autofocus]') ?? dialog.current)?.focus();
    return () => {
      document.body.style.overflow = previousOverflow;
      previousFocus?.focus();
    };
  }, [previousFocus]);

  const onBack = useEffectEvent(() => {
    if (!busy) onClose();
  });
  useEffect(
    () =>
      openDialog({
        level,
        onBack: () => {
          onBack();
        },
      }),
    [level],
  );

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape' && !busy) {
      event.stopPropagation();
      onClose();
    }
    if (event.key !== 'Tab' || !dialog.current) return;
    const focusable = [...dialog.current.querySelectorAll<HTMLElement>(FOCUSABLE)];
    const first = focusable[0];
    const last = focusable.at(-1);
    if (!first || !last) return;
    if (event.shiftKey && (document.activeElement === first || document.activeElement === dialog.current)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  return (
    <div
      className="modal-backdrop"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget && !busy) onClose();
      }}
    >
      <div
        ref={dialog}
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${id}-title`}
        tabIndex={-1}
        onKeyDown={onKeyDown}
      >
        <header className="modal-header">
          <div>
            <h2 id={`${id}-title`}>{title}</h2>
            {subtitle && <p className="modal-subtitle">{subtitle}</p>}
          </div>
          <button type="button" className="modal-close" aria-label={t('applications.form.close')} onClick={onClose} disabled={busy}>
            <X size={18} strokeWidth={2.4} />
          </button>
        </header>
        {children}
      </div>
    </div>
  );
}
