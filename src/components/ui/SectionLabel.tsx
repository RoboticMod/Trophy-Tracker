import React from 'react';
import { NavLink } from 'react-router-dom';
import { cn } from '../../lib/cn';

/**
 * A section's name in the eyebrow style, with an optional link at the far end
 * ("All notes", "+ New note"). No rule and no count: the rows under it draw
 * their own lines.
 */
export const SectionLabel: React.FC<{
  title: React.ReactNode;
  /** A page this section previews, or an action, at the right. */
  link?: { to: string; label: React.ReactNode };
  action?: React.ReactNode;
  className?: string;
}> = ({ title, link, action, className }) => (
  <div className={cn('flex min-h-5 items-center gap-3', className)}>
    <h2 className="eyebrow min-w-0 flex-1 truncate text-gray-600">{title}</h2>
    {link ? (
      <NavLink
        to={link.to}
        className="shrink-0 text-90 text-accent-900 transition-colors hover:text-accent-1000"
      >
        {link.label}
      </NavLink>
    ) : null}
    {action}
  </div>
);
