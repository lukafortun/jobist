import { APPLICATION_STATUSES, type ApplicationContent, type ApplicationStatus } from '@jobist/shared';
import { useI18n } from '../i18n';
import { canEdit } from '../lib/applications';
import { Listbox } from '../Listbox';

/** The status of an application in a list, changed in place: picking another one saves it at once. */
export function StatusSelect({
  content,
  saving,
  onChange,
}: {
  content: ApplicationContent;
  saving: boolean;
  onChange: (status: ApplicationStatus) => void;
}) {
  const { t } = useI18n();
  return (
    <Listbox
      value={content.status}
      options={APPLICATION_STATUSES}
      onChange={onChange}
      label={t('applications.statusOf', { company: content.company })}
      renderValue={(status) => <StatusPill status={status} />}
      renderOption={(status) => <StatusPill status={status} />}
      disabled={saving || !canEdit(content)}
      triggerClassName="vault-status-trigger"
    />
  );
}

function StatusPill({ status }: { status: ApplicationStatus }) {
  const { t } = useI18n();
  return (
    <span className="vault-pill" data-status={status}>
      {t(`applications.status.${status}`)}
    </span>
  );
}
