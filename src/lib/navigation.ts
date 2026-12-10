import { BarChart3, FileText, Home, Library, LucideIcon } from 'lucide-react';

/**
 * The four tabs, fixed. The one copy, for the sidebar and the phone's bar.
 *
 * Tabs used to be reorderable, renameable and hideable; that is gone. Settings
 * from that era may still sit in a stored profile and are ignored.
 */
export interface Tab {
  name: string;
  path: string;
  icon: LucideIcon;
}

export const TABS: readonly Tab[] = [
  { name: 'Home', path: '/', icon: Home },
  { name: 'Notes', path: '/notes', icon: FileText },
  { name: 'Library', path: '/library', icon: Library },
  { name: 'Stats', path: '/stats', icon: BarChart3 },
];

/** The tab a path belongs to, so a page deeper in still lights its tab. */
export const tabFor = (pathname: string): Tab | undefined =>
  TABS.find((tab) => (tab.path === '/' ? pathname === '/' : pathname.startsWith(tab.path)));
