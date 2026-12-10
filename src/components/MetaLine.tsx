import React from 'react';
import { Platform } from '../types';
import { PlatformIcon } from './PlatformIcon';
import { cn } from '../lib/cn';

/**
 * The line of small facts under a title: the platform's mark with no
 * separator after it, then the parts joined by a dim "·" — "86 h · Today".
 * Empty parts are skipped.
 */
export const MetaLine: React.FC<{
  platform?: Platform;
  parts: React.ReactNode[];
  className?: string;
}> = ({ platform, parts, className }) => {
  const shown = parts.filter((part) => part !== null && part !== undefined && part !== false && part !== '');
  return (
    <span
      className={cn(
        'flex min-w-0 items-center gap-1.5 text-75 tabular-nums text-gray-700',
        className,
      )}
    >
      {platform ? <PlatformIcon platform={platform} size={12} className="text-gray-700" /> : null}
      {shown.map((part, index) => (
        <React.Fragment key={index}>
          {index > 0 ? (
            <span aria-hidden className="text-gray-400">
              ·
            </span>
          ) : null}
          <span className="truncate">{part}</span>
        </React.Fragment>
      ))}
    </span>
  );
};
