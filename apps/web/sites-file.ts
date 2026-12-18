import type { Plugin } from 'vite';
// By path, not '@jobist/sites': Vite bundles relative imports into its config, but leaves packages to Node, which does
// not resolve their extensionless TypeScript imports. This module is data only.
import { SITES_FILE, SITES_PATH } from '../../packages/sites/src/sites';

/** Publishes how to read each job site (packages/sites), for the browser extension: in the build, and in development. */
export const sitesFile = (): Plugin => {
  const source = JSON.stringify(SITES_FILE);
  return {
    name: 'jobist-sites-file',
    configureServer(server) {
      server.middlewares.use(SITES_PATH, (_req, res) => {
        res.setHeader('Content-Type', 'application/json').end(source);
      });
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: SITES_PATH.slice(1), source });
    },
  };
};
