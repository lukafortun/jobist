import type { ApplicationKeys } from '@jobist/crypto';
import type { ApplicationContent } from '@jobist/shared';
import { useState } from 'react';
import type { ApplicationRow } from '../lib/applications';
import type { Session } from '../lib/auth';
import { ApplicationDetailDialog } from './ApplicationDetailDialog';
import { ApplicationFormDialog } from './ApplicationFormDialog';

/** What a section needs to show and change applications. */
export interface VaultAccess {
  session: Session;
  keys: ApplicationKeys;
  rows: ApplicationRow[];
  onSaved: (row: ApplicationRow) => void;
  onDeleted: (id: string) => void;
}

/**
 * The application opened from a list: its details, and the form to edit it, which comes back to the details. Looked up
 * in the current list, so it shows the latest version; nothing if it is gone or cannot be decrypted.
 */
export function OpenApplication({ id, access, onClose }: { id: string; access: VaultAccess; onClose: () => void }) {
  const { session, keys, rows, onSaved, onDeleted } = access;
  const [editing, setEditing] = useState(false);
  const row = rows.find(
    (r): r is ApplicationRow & { content: ApplicationContent } => r.application.id === id && r.content !== null,
  );
  if (!row) return null;

  if (editing) {
    const backToDetails = () => {
      setEditing(false);
    };
    return (
      <ApplicationFormDialog
        session={session}
        keys={keys}
        rows={rows}
        editing={row}
        onSaved={(saved) => {
          onSaved(saved);
          backToDetails();
        }}
        onClose={backToDetails}
      />
    );
  }
  return (
    <ApplicationDetailDialog
      row={row}
      onEdit={() => {
        setEditing(true);
      }}
      onDeleted={(deleted) => {
        onDeleted(deleted);
        onClose();
      }}
      onClose={onClose}
    />
  );
}
