import React from 'react';
import { cn } from '../../lib/cn';

/**
 * Two or three equal choices side by side in one tray, the chosen one raised:
 * Sign in / Create account, Search / Custom.
 */
export function Segmented<T extends string>({
  value,
  onChange,
  options,
  label,
  className,
}: {
  value: T;
  onChange: (value: T) => void;
  options: readonly { value: T; label: React.ReactNode }[];
  label: string;
  className?: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className={cn('flex gap-1 rounded-md bg-gray-100 p-1', className)}>
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(option.value)}
            className={cn(
              'h-8 flex-1 rounded-sm px-3 text-90 transition-colors',
              selected ? 'bg-gray-200 font-bold text-gray-1000' : 'text-gray-700 hover:text-gray-900',
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
