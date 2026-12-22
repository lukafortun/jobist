/**
 * Starts the real stack before the tests (nginx, API, migrations, PostgreSQL, and a fake mailbox, from the Docker images built here) with an
 * empty database, and deletes it after. Its project name keeps it apart from any other Jobist stack on this computer.
 */
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const path = (relative: string) => fileURLToPath(new URL(relative, import.meta.url));

const compose = (...args: string[]) => {
  const files = ['--project-name', 'jobist-e2e', '--profile', 'mail', '--env-file', path('compose.env'), '--file', path('../deploy/compose/compose.yaml')];
  return spawnSync('docker', ['compose', ...files, ...args], { stdio: 'inherit' }).status === 0;
};

const stop = () => {
  compose('down', '--volumes', '--remove-orphans');
};

export default function start() {
  // What a previous run left if it was interrupted: its accounts would still be there.
  stop();
  if (!compose('up', '--detach', '--build', '--wait', 'web', 'mailpit')) {
    compose('logs', '--tail', '50');
    stop();
    throw new Error('The stack did not start (is Docker running?)');
  }
  return stop;
}
