import { useState } from 'react';
import { useI18n } from '../../i18n';
import { OpenApplication, type VaultAccess } from '../OpenApplication';
import { dateOf } from './dates';
import { findWaiting, WAITING_DAYS } from './stats';

/** Applications listed before "see the others". */
const SHOWN = 3;

/** The applications to follow up on: sent a while ago, still without a response. Nothing when there are none. */
export function Waiting({ access }: { access: VaultAccess }) {
  const { t, formatDate } = useI18n();
  const [showAll, setShowAll] = useState(false);
  const [opened, setOpened] = useState<string | null>(null);
  const waiting = findWaiting(access.rows);
  const shown = showAll ? waiting : waiting.slice(0, SHOWN);

  return (
    <>
      {waiting.length > 0 && (
        <section className="stats-card stats-waiting">
          <h2>{t('stats.waiting.title', { count: waiting.length })}</h2>
          <p className="stats-card-subtitle">{t('stats.waiting.subtitle', { days: WAITING_DAYS })}</p>
          <ul>
            {shown.map(({ id, company, position, day, days }) => (
              <li key={id}>
                <button
                  type="button"
                  aria-haspopup="dialog"
                  onClick={() => {
                    setOpened(id);
                  }}
                >
                  <span className="stats-waiting-job">
                    <strong>{company}</strong> <span>{position}</span>
                  </span>{' '}
                  <span className="stats-waiting-date">
                    {t('stats.waiting.sentOn', { date: formatDate(dateOf(day), { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' }) })}
                  </span>{' '}
                  <span className="stats-number">{t('stats.days', { count: days })}</span>
                </button>
              </li>
            ))}
          </ul>
          {waiting.length > SHOWN && (
            <button
              type="button"
              className="link-button stats-waiting-more"
              aria-expanded={showAll}
              onClick={() => {
                setShowAll(!showAll);
              }}
            >
              {showAll ? t('stats.waiting.less') : t('stats.waiting.more', { count: waiting.length - SHOWN })}
            </button>
          )}
        </section>
      )}
      {opened !== null && (
        <OpenApplication
          id={opened}
          access={access}
          onClose={() => {
            setOpened(null);
          }}
        />
      )}
    </>
  );
}
