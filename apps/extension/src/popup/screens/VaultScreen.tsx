import type { Device } from '../../lib/storage';
import { AccountActions } from '../vault/AccountActions';
import { CurrentTab } from '../vault/CurrentTab';

interface Props {
  device: Device;
  /** Save the current page right away, if it can be. */
  quickSave: boolean;
  onChange: () => Promise<void>;
}

/** The unlocked vault: the current page (already saved? save it), and the account's actions. */
export function VaultScreen({ device, quickSave, onChange }: Props) {
  return (
    <div className="stack">
      <p className="muted account">
        {device.email} · {new URL(device.serverUrl).host}
      </p>
      <CurrentTab quickSave={quickSave} />
      <AccountActions serverUrl={device.serverUrl} onChange={onChange} />
    </div>
  );
}
