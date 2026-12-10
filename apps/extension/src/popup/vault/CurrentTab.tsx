import { SavedList } from './SavedList';
import { SaveForm } from './SaveForm';
import { useCurrentTab } from './useCurrentTab';

/** The current page: whether it is already in the vault, and a form to save it. */
export function CurrentTab() {
  const { tab, saved, refreshSaved } = useCurrentTab();

  if (!tab) return <p className="muted">Open a job posting to save it.</p>;

  return (
    <section className="card stack">
      <p className="tab-title" title={tab.url}>
        {tab.title || new URL(tab.url).host}
      </p>
      {saved === null && <p className="muted">Checking…</p>}
      {saved !== null && saved.length > 0 && <SavedList saved={saved} />}
      <SaveForm tab={tab} again={(saved?.length ?? 0) > 0} onSaved={() => refreshSaved(tab.url)} />
    </section>
  );
}
