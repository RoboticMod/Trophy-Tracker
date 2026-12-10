import React, { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { FileText, FolderPlus, Gamepad2, Plus } from 'lucide-react';
import { EASE_OUT } from '../lib/motion';
import { cn } from '../lib/cn';

/**
 * The one "+": New note, Add game, New folder. In the sidebar beside the
 * wordmark (36px), and in a phone's header (40px, 44px target).
 */
export const AddMenu: React.FC<{
  size: 'desktop' | 'phone';
  onNewNote: () => void;
  onAddGame: () => void;
  onNewFolder: () => void;
}> = ({ size, onNewNote, onAddGame, onNewFolder }) => {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const location = useLocation();

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  useEffect(() => setOpen(false), [location.pathname, location.search]);

  const item = (label: string, Icon: React.ElementType, run: () => void) => (
    <button
      type="button"
      role="menuitem"
      onClick={() => {
        setOpen(false);
        run();
      }}
      className="flex h-11 w-full items-center gap-2.5 rounded-sm px-2.5 text-left text-90 font-bold text-gray-800 transition-colors hover:bg-white/8 hover:text-gray-1000 lg:h-9"
    >
      <Icon size={16} className="shrink-0 text-gray-600" />
      {label}
    </button>
  );

  return (
    <div ref={rootRef} className={cn('relative shrink-0', size === 'phone' && 'flex h-11 w-11 items-center justify-center')}>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="New"
        className={cn(
          'flex items-center justify-center rounded-control bg-gradient-to-br from-accent-600 to-accent-500 text-gray-1000 shadow-[inset_0_1px_0_rgb(255_255_255/0.3),0_0_14px_-5px_var(--color-accent-700)] transition-colors hover:from-accent-650 hover:to-accent-600',
          size === 'desktop' ? 'h-8 w-8' : 'h-10 w-10',
        )}
      >
        <Plus size={size === 'desktop' ? 17 : 20} />
      </button>

      <AnimatePresence>
        {open ? (
          <motion.div
            role="menu"
            initial={{ opacity: 0, y: -4, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.98 }}
            transition={{ duration: 0.16, ease: EASE_OUT }}
            className="absolute right-0 top-full z-50 mt-1.5 w-48 rounded-md border border-gray-300/70 bg-gray-100 p-1 shadow-[inset_0_1px_0_rgb(255_255_255/0.07),var(--shadow-xl)]"
          >
            {item('New note', FileText, onNewNote)}
            {item('Add game', Gamepad2, onAddGame)}
            {item('New folder', FolderPlus, onNewFolder)}
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
};
