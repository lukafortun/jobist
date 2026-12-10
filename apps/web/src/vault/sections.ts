import { useEffect, useState } from 'react';
import { VAULT_PATH } from '../lib/routes';

/** Sections of the vault, each at its own address: /app/applications, /app/saved, /app/stats, /app/settings. */
export const SECTIONS = ['applications', 'saved', 'stats', 'settings'] as const;
export type Section = (typeof SECTIONS)[number];

export const DEFAULT_SECTION: Section = 'applications';

export const sectionPath = (section: Section) => `${VAULT_PATH}/${section}`;

/** The section of an address; null for anything else under /app (`/app` itself, unknown or old addresses). */
export const sectionFromPath = (pathname: string): Section | null => {
  const name = pathname.startsWith(`${VAULT_PATH}/`) ? pathname.slice(VAULT_PATH.length + 1).replace(/\/$/, '') : '';
  return (SECTIONS as readonly string[]).includes(name) ? (name as Section) : null;
};

/**
 * The current section, from the address, and a way to go to another one. Going to a section adds a history entry, so
 * Back and Forward move between sections. An address that is not a section (`/app`, a typo) shows the default one and
 * is replaced by its address.
 */
export const useVaultSection = (): [Section, (section: Section) => void] => {
  const [section, setSection] = useState<Section>(() => sectionFromPath(window.location.pathname) ?? DEFAULT_SECTION);

  useEffect(() => {
    if (sectionFromPath(window.location.pathname) === null) {
      window.history.replaceState(null, '', sectionPath(DEFAULT_SECTION) + window.location.search);
    }
    const onPopState = () => {
      setSection(sectionFromPath(window.location.pathname) ?? DEFAULT_SECTION);
    };
    window.addEventListener('popstate', onPopState);
    return () => {
      window.removeEventListener('popstate', onPopState);
    };
  }, []);

  const navigate = (next: Section) => {
    if (next === section) return;
    window.history.pushState(null, '', sectionPath(next));
    setSection(next);
  };

  return [section, navigate];
};
