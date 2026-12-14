import { useMemo, useState, type ReactNode } from 'react';
import { useI18n } from '../../i18n';
import type { VaultAccess } from '../OpenApplication';
import { dateOf } from './dates';
import { computeStats, PERIODS, type Bucket, type Period, type Source, type Stats } from './stats';
import { Waiting } from './Waiting';
import './stats.css';

/** More columns than this: only every other one has its date written under it. */
const MAX_DATED_COLUMNS = 9;

/** Statistics of the job search, over a period. Everything is computed here, from the decrypted applications. */
export function StatsPage({ access }: { access: VaultAccess }) {
  const { t } = useI18n();
  const { rows } = access;
  const [period, setPeriod] = useState<Period>(90);
  const stats = useMemo(() => computeStats(rows, period), [rows, period]);
  const unreadable = rows.filter(({ content }) => content === null).length;

  return (
    <>
      <div className="vault-header">
        <div>
          <h1 className="vault-title">{t('stats.title')}</h1>
          <p className="vault-subtitle">{t('stats.subtitle')}</p>
        </div>
        <div className="stats-periods" role="group" aria-label={t('stats.period')}>
          {PERIODS.map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={value === period}
              onClick={() => {
                setPeriod(value);
              }}
            >
              {value === null ? t('stats.allTime') : t('stats.days', { count: value })}
            </button>
          ))}
        </div>
      </div>

      {stats.sent === 0 ? (
        <>
          <p className="vault-empty">{t(period === null ? 'stats.empty' : 'stats.emptyPeriod')}</p>
          <div className="stats-grid">
            <Waiting access={access} />
          </div>
        </>
      ) : (
        <div className="stats-grid">
          <Tiles stats={stats} />
          <Waiting access={access} />
          <Timeline timeline={stats.timeline} period={period} />
          <Funnel stats={stats} />
          <Statuses stats={stats} />
          <Sources sources={stats.sources} />
        </div>
      )}
      {unreadable > 0 && <p className="stats-note">{t('stats.unreadable', { count: unreadable })}</p>}
    </>
  );
}

/** Formats a share of a total as a percentage, and both together: "10 · 42 %". */
const useShare = () => {
  const { formatNumber } = useI18n();
  const percent = (part: number, total: number) => formatNumber(total === 0 ? 0 : part / total, { style: 'percent' });
  return { percent, countAndPercent: (part: number, total: number) => `${formatNumber(part)} · ${percent(part, total)}` };
};

function Tiles({ stats }: { stats: Stats }) {
  const { t, formatNumber } = useI18n();
  const { percent } = useShare();
  const { sent, change, responses, interviews, offers, responseTime } = stats;
  const days = (count: number) => formatNumber(count, { maximumFractionDigits: 1 });
  return (
    <dl className="stats-tiles">
      <Tile
        label={t('stats.sent')}
        value={formatNumber(sent)}
        note={
          change === null
            ? t('stats.sinceStart')
            : t('stats.change', { change: formatNumber(change, { signDisplay: 'exceptZero' }) })
        }
      />
      <Tile label={t('stats.responseRate')} value={percent(responses, sent)} note={t('stats.responses', { count: responses, total: sent })} />
      <Tile label={t('stats.interviews')} value={formatNumber(interviews)} note={t('stats.offers', { count: offers })} />
      <Tile
        label={t('stats.responseTime')}
        value={responseTime ? t('stats.daysShort', { count: formatNumber(Math.round(responseTime.average)) }) : '—'}
        note={
          responseTime
            ? t('stats.median', { days: t('stats.daysShort', { count: days(responseTime.median) }), count: responseTime.count })
            : t('stats.responseTimeUnknown')
        }
      />
    </dl>
  );
}

function Tile({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="stats-card stats-tile">
      <dt>{label}</dt>
      <dd>
        <strong>{value}</strong>
        <span>{note}</span>
      </dd>
    </div>
  );
}

function Card({ className, title, subtitle, children }: { className: string; title: string; subtitle: string; children: ReactNode }) {
  return (
    <section className={`stats-card ${className}`}>
      <h2>{title}</h2>
      <p className="stats-card-subtitle">{subtitle}</p>
      {children}
    </section>
  );
}

/** Applications sent by week or month, as columns. The best one stands out (the latest, if several are equal). */
function Timeline({ timeline: { unit, buckets }, period }: { timeline: Stats['timeline']; period: Period }) {
  const { t, formatDate } = useI18n();
  const max = Math.max(...buckets.map(({ count }) => count), 1);
  const best = buckets.findLastIndex(({ count }) => count === max);
  const format = (day: number, options: Intl.DateTimeFormatOptions) => formatDate(dateOf(day), { timeZone: 'UTC', ...options });
  const label = ({ from }: Bucket) => format(from, unit === 'week' ? { day: 'numeric', month: 'short' } : { month: 'short' });
  const fullLabel = ({ from, to }: Bucket) =>
    unit === 'month'
      ? format(from, { month: 'long', year: 'numeric' })
      : from === to
        ? format(from, { day: 'numeric', month: 'long' })
        : t('stats.range', { from: format(from, { day: 'numeric', month: 'short' }), to: format(to, { day: 'numeric', month: 'short' }) });
  // Counted from the last column, so that the most recent one always has its date.
  const dated = (i: number) => buckets.length <= MAX_DATED_COLUMNS || (buckets.length - 1 - i) % 2 === 0;

  return (
    <Card
      className="stats-timeline"
      title={t(unit === 'week' ? 'stats.byWeek' : 'stats.byMonth')}
      subtitle={period === null ? t(unit === 'week' ? 'stats.sinceStart' : 'stats.lastMonths', { count: buckets.length }) : t('stats.lastDays', { count: period })}
    >
      <ol className="stats-columns">
        {buckets.map((bucket, i) => (
          <li key={bucket.from} data-best={i === best || undefined}>
            <span className="sr-only">
              {t('stats.bucket', { period: fullLabel(bucket), applications: t('stats.applications', { count: bucket.count }) })}
            </span>
            <span className="stats-tooltip" aria-hidden="true">
              <strong>{t('stats.applications', { count: bucket.count })}</strong>
              {fullLabel(bucket)}
            </span>
            <span className="stats-column" aria-hidden="true">
              <span className="stats-column-value">{bucket.count}</span>
              <span className="stats-column-bar" style={{ height: `${String((bucket.count / max) * 100)}%` }} />
            </span>
            <span className="stats-column-label" aria-hidden="true">
              {dated(i) && label(bucket)}
            </span>
          </li>
        ))}
      </ol>
    </Card>
  );
}

/** A labelled bar: what it measures is written next to it, so the bar itself is only drawn. */
function Bar({ share }: { share: number }) {
  return (
    <span className="stats-bar" aria-hidden="true">
      <span style={{ width: `${String(share * 100)}%` }} />
    </span>
  );
}

/** How many applications reached each step, whatever happened to them next. */
function Funnel({ stats: { sent, responses, interviews, offers } }: { stats: Stats }) {
  const { t } = useI18n();
  const { countAndPercent } = useShare();
  const steps = [
    { name: 'sent', count: sent },
    { name: 'responses', count: responses },
    { name: 'interviews', count: interviews },
    { name: 'offers', count: offers },
  ] as const;
  return (
    <Card className="stats-funnel" title={t('stats.funnel.title')} subtitle={t('stats.funnel.subtitle')}>
      <ul>
        {steps.map(({ name, count }) => (
          <li key={name} data-step={name}>
            <span className="stats-name">{t(`stats.funnel.${name}`)}</span>
            <span className="stats-number">{countAndPercent(count, sent)}</span>
            <Bar share={count / sent} />
          </li>
        ))}
      </ul>
    </Card>
  );
}

/** Where the applications are now: one bar split by status, and its legend with the numbers. */
function Statuses({ stats: { sent, statuses } }: { stats: Stats }) {
  const { t } = useI18n();
  const { countAndPercent } = useShare();
  return (
    <Card className="stats-statuses" title={t('stats.byStatus')} subtitle={t('stats.applications', { count: sent })}>
      <div className="stats-split" aria-hidden="true">
        {statuses.map(({ status, count }) => (
          <span key={status} data-status={status} style={{ flexGrow: count }} title={`${t(`applications.status.${status}`)} : ${countAndPercent(count, sent)}`} />
        ))}
      </div>
      <ul>
        {statuses.map(({ status, count }) => (
          <li key={status}>
            <span className="stats-swatch" data-status={status} aria-hidden="true" />
            <span className="stats-name">{t(`applications.status.${status}`)}</span>
            <span className="stats-number">{countAndPercent(count, sent)}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

/** Which sites the postings come from. The bars are relative to the first one. */
function Sources({ sources }: { sources: Source[] }) {
  const { t, formatNumber } = useI18n();
  const max = Math.max(...sources.map(({ count }) => count), 1);
  const name = (source: Source) => (source.kind === 'site' ? source.name : t(source.kind === 'none' ? 'stats.noSource' : 'stats.otherSources'));
  return (
    <Card className="stats-sources" title={t('stats.bySource')} subtitle={t('stats.bySourceSubtitle')}>
      <ul>
        {sources.map((source) => (
          <li key={source.kind === 'site' ? source.name : source.kind}>
            <span className="stats-name" title={name(source)}>
              {name(source)}
            </span>
            <Bar share={source.count / max} />
            <span className="stats-number">{formatNumber(source.count)}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}
