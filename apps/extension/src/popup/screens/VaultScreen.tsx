import type { Device } from '../../lib/storage';
import { AccountActions } from '../vault/AccountActions';
import { CurrentTab } from '../vault/CurrentTab';

/** The unlocked vault: the current page (already saved? save it), and the account's actions. */
export function VaultScreen({ device, onChange }: { device: Device; onChange: () => Promise<void> }) {
  return (
    <div className="stack">
      <p className="muted account">
        {device.email} · {new URL(device.serverUrl).host}
      </p>
      <CurrentTab />
      <AccountActions serverUrl={device.serverUrl} onChange={onChange} />
    </div>
  );
}
