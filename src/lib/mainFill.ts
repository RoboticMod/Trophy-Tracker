import { createContext, useContext, useEffect } from 'react';

/**
 * Lets a page lay out its own panes edge to edge on a wide screen: main drops
 * its padding and the content column, and stops scrolling, so each pane can
 * scroll on its own (Notes, Library: list beside page). A count of claims, so
 * one page unmounting as the next mounts never switches it off under it.
 */
export const MainFlushContext = createContext<(() => () => void) | null>(null);

export function useMainFlush(active = true): void {
  const claim = useContext(MainFlushContext);
  useEffect(() => {
    if (!active || !claim) return;
    return claim();
  }, [active, claim]);
}
