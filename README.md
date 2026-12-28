<p align="center">
  <img src="apps/web/src/assets/logo-mark.svg" alt="" width="72" height="72" />
</p>

<h1 align="center">Jobist</h1>

<p align="center">
  A job application tracker with end-to-end encryption<br />
  <i>your applications are encrypted in your browser, and the server only ever stores data it cannot read.</i>
</p>

<p align="center">
  <a href="https://github.com/lukafortun/jobist/actions/workflows/ci.yml"><img src="https://github.com/lukafortun/jobist/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
  <img src="https://img.shields.io/badge/status-alpha-dc7d45" alt="Status: alpha" />
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-AGPL--3.0-54453e" alt="License: AGPL-3.0" /></a>
</p>

<p align="center">
  <a href="https://jobist.org"><b>jobist.org</b></a> ·
  <a href="https://chromewebstore.google.com/detail/jobist/bjehaphkkncoighgfaboganljdpedkig">Chrome extension</a> ·
  <a href="https://addons.mozilla.org/firefox/addon/jobist/">Firefox extension</a>
</p>

<p align="center">
  <img src="apps/extension/store/screenshots/4-vault.png" alt="The list of applications, with their status, position and location" width="800" />
</p>

---

> [!WARNING]
> Jobist is in **alpha**. Expect breaking changes, and keep a backup of anything you track with it.

## Features

- **One list for your job search**: company, position, status, salary, location, the full posting text and your
  notes, from the first bookmark to the signed offer.
- **Fast to use**: search, filter by status, sort by any column, change a status right from the table.
- **End-to-end encrypted**: nothing readable ever leaves your browser (see [Security](#security)).
- **Browser extension**: save a posting from any job site in one click, and see when it is already in your vault. For
  [Chrome](https://chromewebstore.google.com/detail/jobist/bjehaphkkncoighgfaboganljdpedkig) and
  [Firefox](https://addons.mozilla.org/firefox/addon/jobist/).
- **Self-hostable**: with Docker Compose or Helm. Or use [jobist.org](https://jobist.org).

## Security

Jobist is built so that the server **cannot** read your data, even if its database leaks.

```mermaid
sequenceDiagram
  participant B as Your browser
  participant S as Server
  Note over B: Your password is turned into two keys<br/>(Argon2id + HKDF): a login key and an unlock key
  B->>S: Login key, to prove who you are
  S-->>B: Your data key, encrypted with your unlock key
  Note over B: Decrypts the data key<br/>with the unlock key
  B->>S: Your applications, encrypted with the data key (AES-256-GCM)
  Note over S: Stores only what it cannot read:<br/>no password, no key, no data in clear
```

- Your password never leaves your browser. It is stretched with **Argon2id**, and keys are derived from it with
  **HKDF**: one proves who you are to the server, the other unlocks your data key.
- Each application is encrypted with **AES-256-GCM** under that data key, in your browser, before it is sent.
- At sign-up you get a **recovery key**, the only other way to unlock your data. Lose both your password and the
  recovery key, and no one (not even the server's admin) can recover your data.
- The server does not reveal whether an account exists, rate-limits authentication and emails, and is served with a
  strict Content Security Policy (Trusted Types included).

## Quick start

With Docker and Docker Compose:

```sh
git clone https://github.com/lukafortun/jobist && cd jobist/deploy/compose
cp .env.example .env
# fill in POSTGRES_PASSWORD and PRELOGIN_SECRET (openssl rand -base64 48)
docker compose up -d --build
```

Then open <http://localhost:8080>. The first account you create becomes the administrator.

## Deployment

| Method | Where | For |
| --- | --- | --- |
| Docker Compose | [`deploy/compose`](deploy/compose) | a single server, or trying it out |
| Helm chart | [`deploy/helm/jobist`](deploy/helm/jobist) | Kubernetes |

Released images are published on GitHub Container Registry for amd64 and arm64:
`ghcr.io/lukafortun/jobist-api`, `jobist-web` and `jobist-migrate` (database migrations).

```sh
helm install jobist deploy/helm/jobist -n jobist --create-namespace \
  --set publicUrl=https://jobist.example.com --set ingress.host=jobist.example.com
```

### On a server with Docker Compose

[`compose.prod.yaml`](deploy/compose/compose.prod.yaml) runs the released images behind [Caddy](https://caddyserver.com),
which gets and renews the HTTPS certificate. Point your domain's DNS at the server and open ports 80 and 443, then:

```sh
git clone https://github.com/lukafortun/jobist && cd jobist/deploy/compose
cp .env.example .env   # fill in DOMAIN, JOBIST_VERSION, POSTGRES_PASSWORD and PRELOGIN_SECRET (openssl rand -hex 32)
docker compose -f compose.prod.yaml up -d
```

Logs contain visitors' IP addresses: they go to the server's journal, so limit how long it keeps them, e.g. 30 days with
`MaxRetentionSec=30day` in `/etc/systemd/journald.conf`, then `sudo systemctl restart systemd-journald`.

To update, change `JOBIST_VERSION` in `.env` and run the same command: migrations run first. Back up the `pgdata`
volume: without it, the encrypted data cannot be recovered.

Whatever the method, serve Jobist over **HTTPS**: session cookies are `Secure`, so logging in only works over HTTPS
(or on `localhost`).

### Monitoring

Optional, and off by default: Prometheus and Grafana, with node-exporter (the server) and cAdvisor (the containers).
They take about 400 MB of memory. In `deploy/compose/.env`, with either compose file:

```sh
COMPOSE_PROFILES=monitoring
GRAFANA_ADMIN_PASSWORD=   # openssl rand -hex 32
GRAFANA_DB_PASSWORD=      # another one
```

Then run the usual `docker compose … up -d`. Grafana only listens on the server's own `127.0.0.1`: from your computer,
open a tunnel, then log in as `admin` on <http://localhost:3001>.

```sh
ssh -L 3001:127.0.0.1:3001 user@your-server
```

| Dashboard | Shows |
| --- | --- |
| API | requests, errors and durations per route, and the Node.js process |
| Server | CPU, memory and disk of the server, and what each container uses |
| Product | accounts, active accounts and applications, as totals only |

- **What is public**: nothing. The API serves `/metrics` on a separate port (`METRICS_PORT`) that no proxy forwards to,
  and Prometheus has no published port.
- **What Grafana can read**: its database user is read-only and limited to
  [views of totals](deploy/compose/monitoring/postgres/monitoring.sql), without emails or identifiers.
- **To change a dashboard**: edit it in Grafana, export its JSON, and replace its file in
  [`monitoring/grafana/dashboards`](deploy/compose/monitoring/grafana/dashboards).
- **To change a password**: `GRAFANA_DB_PASSWORD` in `.env`, then `up -d`. Grafana's own is only read at its first start:
  change it in Grafana.
- **To turn it off**: stop it with `docker compose … down` (without `-v`, which deletes the data), empty the three
  variables, then `up -d`.

### Configuration

The API is configured with environment variables. The main ones:

| Variable | Required | Description |
| --- | --- | --- |
| `DATABASE_URL` | yes | PostgreSQL connection URL |
| `PRELOGIN_SECRET` | yes | Random secret, at least 32 characters. Never change it once users exist. |
| `PUBLIC_URL` | | Address of the site, used in the links of emails |
| `REGISTRATION_OPEN` | | `false` to allow only the first account (the admin) |
| `CONTACT_EMAIL` | | Shown in the privacy policy, for requests about personal data |
| `SMTP_URL`, `MAIL_FROM` | | Turn on email verification of new accounts |
| `TRUST_PROXY` | | Number of reverse proxies in front of the API, to rate-limit by the real client IP |
| `METRICS_PORT` | | Port of the Prometheus metrics, off by default. Set by the compose files; never make it public. |

The full list, with rate limits and durations, is in [`deploy/compose/.env.example`](deploy/compose/.env.example) and
[`apps/api/src/config/env.ts`](apps/api/src/config/env.ts).

## Development

Requirements: Node.js 22 or later, pnpm, and Docker for the database.

```sh
pnpm install
docker run -d --name jobist-db -p 5432:5432 \
  -e POSTGRES_USER=jobist -e POSTGRES_PASSWORD=jobist -e POSTGRES_DB=jobist postgres:17-alpine
cp apps/api/.env.example apps/api/.env          # fill in PRELOGIN_SECRET (openssl rand -base64 48)
pnpm --filter @jobist/api exec drizzle-kit migrate
pnpm dev                                        # API on :3000, web app on http://localhost:5173
```

| Command | |
| --- | --- |
| `pnpm test` | All tests: unit, API integration (in-memory PostgreSQL), front components |
| `pnpm e2e` | End-to-end tests: Chromium and Firefox against the real stack, started in Docker for the time of the tests. First: `pnpm exec playwright install chromium firefox` |
| `pnpm lint` | ESLint, with strict type-checked rules |
| `pnpm typecheck` | TypeScript in every package |
| `pnpm build` | Builds every app |

### Releases

The server and the browser extension have separate versions, each released by pushing a tag on `main`:

| | Version in | Tag | Publishes |
| --- | --- | --- | --- |
| Server: API, web app, migrations | `apps/api/package.json`, `apps/web/package.json`, and `appVersion` in `deploy/helm/jobist/Chart.yaml` | `v1.2.3` | Docker images, GitHub release |
| Extension | `apps/extension/package.json` | `extension-v1.2.3` | GitHub release with the Chrome and Firefox builds |

Change the version in a pull request, then tag the merged commit; a tag that does not match is refused. Packages in
`packages/` are not published, so they have no version.

Any extension may talk to any server: users update the two at different times. Keep the API compatible with released
extensions: add fields and routes, do not rename or remove them.

### Job sites

The extension reads most job sites on its own. For those where it misses something, a folder in
[`packages/sites/src/sites`](packages/sites/src/sites) says where each field is, with CSS selectors. To add or fix a site,
change its `site.ts`, with a made-up page of the same structure in `fixtures/` to test it.

The web app publishes these settings (`/sites.v1.json`) and the extension reads them from the user's server: they ship
with a server release, without a new version of the extension.

### Project layout

```
apps/
  api/         Express API: Drizzle ORM on PostgreSQL, TypeBox validation
  web/         React front: landing page and the vault, plus its nginx configuration
  extension/   Browser extension, for Chrome and Firefox
packages/
  client/      Client logic shared by the web app and the extension: API client, login, encrypted applications
  crypto/      Client-side cryptography: key derivation, key wrapping, encryption
  i18n/        Translation system shared by the web app and the extension (each has its own texts)
  shared/      Schemas and types shared by the API and the clients
  sites/       Reads job postings out of web pages, with a configuration per job site
deploy/        Docker Compose, Helm chart
e2e/           End-to-end tests (Playwright)
```

## License

[GNU Affero General Public License v3.0 only](LICENSE). You may use, change and share Jobist; if you offer a changed
version to others over a network, you must give them its source code.
