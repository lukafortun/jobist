import { Bookmark, Briefcase, ChartColumn, SlidersHorizontal, type LucideIcon } from 'lucide-react';
import type { Section } from './sections';

const ICONS: Record<Section, LucideIcon> = {
  applications: Briefcase,
  saved: Bookmark,
  stats: ChartColumn,
  settings: SlidersHorizontal,
};

/** Icon of a section, in the text's color. Decorative: the name is always next to it. */
export function SectionIcon({ section }: { section: Section }) {
  const Icon = ICONS[section];
  return <Icon className="vault-nav-icon" />;
}
