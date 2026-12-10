import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronRight,
  EyeOff,
  ExternalLink,
  Info,
  Minus,
  Play,
  Plus,
  Trophy,
  X,
} from 'lucide-react';
import { useGame } from '../../context/GameContext';
import {
  Block,
  formatTime,
  parseTime,
  parseYouTube,
  youTubeEmbedUrl,
  youTubeThumbUrl,
  youTubeWatchUrl,
} from '../../lib/notes';
import { completionPercent, isPerfect, meterTone } from '../../lib/completion';
import { TrophyBadge } from '../TrophyBadge';
import { PlatformIcon } from '../PlatformIcon';
import { Meter, Select } from '../ui';
import { cn } from '../../lib/cn';

/* -------------------------------------------------------------------------- */
/* Shared                                                                      */
/* -------------------------------------------------------------------------- */

/** What every text field in a block needs from the editor. */
export interface TextHandlers {
  /** Enter without Shift, outside the "/" menu. */
  onEnter?: () => void;
  /** Backspace in an empty field. */
  onEmptyBackspace?: () => void;
  /** Any other key, first — return true to stop the field handling it. */
  onKey?: (event: React.KeyboardEvent<HTMLTextAreaElement>) => boolean;
  onPaste?: (event: React.ClipboardEvent<HTMLTextAreaElement>) => void;
  /** Focus this field when the token changes to a new value. */
  focusToken?: number;
  onFocus?: () => void;
}

/**
 * A textarea that grows with what is in it, one line by default. Plain text
 * only: v1 has no rich text.
 */
export const AutoText: React.FC<
  TextHandlers & {
    value: string;
    onChange: (value: string) => void;
    placeholder?: string;
    className?: string;
    ariaLabel?: string;
    readOnly?: boolean;
  }
> = ({
  value,
  onChange,
  placeholder,
  className,
  ariaLabel,
  readOnly,
  onEnter,
  onEmptyBackspace,
  onKey,
  onPaste,
  focusToken,
  onFocus,
}) => {
  const ref = useRef<HTMLTextAreaElement>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = '0px';
    el.style.height = `${el.scrollHeight}px`;
  }, [value]);

  useEffect(() => {
    if (!focusToken || !ref.current) return;
    const el = ref.current;
    el.focus({ preventScroll: false });
    el.setSelectionRange(el.value.length, el.value.length);
  }, [focusToken]);

  return (
    <textarea
      ref={ref}
      rows={1}
      value={value}
      readOnly={readOnly}
      aria-label={ariaLabel}
      placeholder={placeholder}
      onFocus={onFocus}
      onPaste={onPaste}
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={(e) => {
        if (onKey?.(e)) return;
        if (e.key === 'Enter' && !e.shiftKey && onEnter && !e.nativeEvent.isComposing) {
          e.preventDefault();
          onEnter();
        } else if (e.key === 'Backspace' && value === '' && onEmptyBackspace) {
          e.preventDefault();
          onEmptyBackspace();
        }
      }}
      className={cn(
        'block w-full resize-none overflow-hidden bg-transparent outline-none placeholder:text-gray-500',
        className,
      )}
    />
  );
};

/** One of the block's inline number fields: label beside a small box. */
const NumberBox: React.FC<{
  label: string;
  value: number | undefined;
  onChange: (value: number | undefined) => void;
  min?: number;
}> = ({ label, value, onChange, min = 0 }) => (
  <label className="flex items-center gap-2 text-75 text-gray-700">
    {label}
    <input
      type="number"
      inputMode="numeric"
      min={min}
      value={value ?? ''}
      onChange={(e) => {
        const n = e.target.value === '' ? undefined : Number(e.target.value);
        onChange(n !== undefined && Number.isFinite(n) ? Math.max(min, n) : undefined);
      }}
      className="h-9 w-18 rounded-sm bg-gray-200 px-2 text-90 text-gray-1000 outline-none focus:ring-1 focus:ring-accent-700"
    />
  </label>
);

/** The −/+ pair on a counter. 44px targets, as everywhere on a phone. */
const StepButton: React.FC<{ label: string; onClick: () => void; children: React.ReactNode }> = ({
  label,
  onClick,
  children,
}) => (
  <button
    type="button"
    aria-label={label}
    onClick={onClick}
    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md bg-gray-200 text-gray-900 transition-colors hover:bg-gray-300 active:scale-95 lg:h-10 lg:w-10"
  >
    {children}
  </button>
);

/* -------------------------------------------------------------------------- */
/* Blocks                                                                      */
/* -------------------------------------------------------------------------- */

export interface BlockProps<T extends Block['type']> extends TextHandlers {
  block: Extract<Block, { type: T }>;
  onChange: (updates: Partial<Block>) => void;
  /** The block menu asked for this block's settings. */
  settingsOpen?: boolean;
  onCloseSettings?: () => void;
}

const surface = 'rounded-lg bg-gray-100 px-4.5 py-4 lg:px-5';

export const TextBlock: React.FC<BlockProps<'text'> & { placeholder?: string }> = ({
  block,
  onChange,
  placeholder,
  ...handlers
}) => (
  <AutoText
    {...handlers}
    value={block.text}
    onChange={(text) => onChange({ text })}
    placeholder={placeholder}
    ariaLabel="Text"
    className="py-1 text-150 leading-[1.625rem] text-gray-800"
  />
);

export const HeadingBlock: React.FC<BlockProps<'heading'>> = ({ block, onChange, ...handlers }) => (
  <AutoText
    {...handlers}
    value={block.text}
    onChange={(text) => onChange({ text })}
    placeholder="Heading"
    ariaLabel="Heading"
    className="pt-3 text-300 font-bold leading-8 tracking-tight text-gray-1000"
  />
);

export const CheckBlock: React.FC<BlockProps<'check'>> = ({ block, onChange, ...handlers }) => (
  <div className="flex items-start gap-3">
    <button
      type="button"
      role="checkbox"
      aria-checked={block.done}
      aria-label={block.done ? 'Mark not done' : 'Mark done'}
      onClick={() => onChange({ done: !block.done })}
      className="-m-2.5 flex h-11 w-11 shrink-0 items-center justify-center lg:-m-2 lg:h-9 lg:w-9"
    >
      <span
        className={cn(
          'flex h-5 w-5 items-center justify-center rounded-[6px] transition-colors',
          block.done ? 'bg-violet-900' : 'border-2 border-violet-900/35',
        )}
      >
        {block.done ? <Check size={13} strokeWidth={3} className="text-gray-50" /> : null}
      </span>
    </button>
    <AutoText
      {...handlers}
      value={block.text}
      onChange={(text) => onChange({ text })}
      placeholder="To do"
      ariaLabel="Checklist item"
      className={cn(
        'text-200 leading-6',
        block.done ? 'text-gray-600 line-through' : 'text-gray-900',
      )}
    />
  </div>
);

export const CounterBlock: React.FC<BlockProps<'counter'>> = ({
  block,
  onChange,
  settingsOpen,
  onCloseSettings,
  ...handlers
}) => {
  const step = block.step ?? 1;
  const atGoal = block.goal !== undefined && block.value >= block.goal;
  return (
    <div className={cn(surface, 'flex flex-col gap-3')}>
      <div className="flex items-center gap-3">
        <AutoText
          {...handlers}
          value={block.label}
          onChange={(label) => onChange({ label })}
          placeholder="Counter"
          ariaLabel="Counter name"
          className="min-w-0 flex-1 text-90 text-gray-700"
        />
        <StepButton label={`Minus ${step}`} onClick={() => onChange({ value: Math.max(0, block.value - step) })}>
          <Minus size={18} />
        </StepButton>
        <span className="min-w-14 text-center tabular-nums">
          <span className={cn('text-600 font-bold leading-8', atGoal ? 'text-accent-900' : 'text-gray-1000')}>
            {block.value}
          </span>
          {block.goal !== undefined ? (
            <span className="text-90 text-gray-600">/{block.goal}</span>
          ) : null}
        </span>
        <StepButton label={`Plus ${step}`} onClick={() => onChange({ value: block.value + step })}>
          <Plus size={18} />
        </StepButton>
      </div>
      {block.goal !== undefined ? (
        <Meter
          value={(block.value / block.goal) * 100}
          tone="accent"
          label={`${block.label || 'Counter'} toward its goal`}
        />
      ) : null}
      {settingsOpen ? (
        <div className="flex flex-wrap items-center gap-4 border-t border-gray-200 pt-3">
          <NumberBox label="Step" value={block.step} min={1} onChange={(n) => onChange({ step: n ?? 1 })} />
          <NumberBox label="Goal" value={block.goal} min={1} onChange={(n) => onChange({ goal: n })} />
          <NumberBox label="Value" value={block.value} onChange={(n) => onChange({ value: n ?? 0 })} />
          <button
            type="button"
            onClick={onCloseSettings}
            className="ml-auto h-9 rounded-sm px-3 text-75 font-bold text-accent-900 hover:bg-accent-700/12"
          >
            Done
          </button>
        </div>
      ) : null}
    </div>
  );
};

export const ProgressBlock: React.FC<BlockProps<'progress'>> = ({ block, onChange, ...handlers }) => (
  <div className={cn(surface, 'flex flex-col gap-3')}>
    <div className="flex items-center gap-3">
      <AutoText
        {...handlers}
        value={block.label}
        onChange={(label) => onChange({ label })}
        placeholder="Progress"
        ariaLabel="Progress name"
        className="min-w-0 flex-1 text-90 text-gray-700"
      />
      <span className="text-200 font-bold tabular-nums text-gray-1000">{block.value}%</span>
    </div>
    <input
      type="range"
      min={0}
      max={100}
      value={block.value}
      aria-label={`${block.label || 'Progress'}, percent`}
      onChange={(e) => onChange({ value: Number(e.target.value) })}
      className="note-range w-full"
      style={{ '--fill': `${block.value}%` } as React.CSSProperties}
    />
  </div>
);

export const TrophiesBlock: React.FC<BlockProps<'trophies'> & { noteGameIds: string[] }> = ({
  block,
  onChange,
  noteGameIds,
}) => {
  const { games } = useGame();
  const game = games.find((g) => g.id === block.gameId);

  if (!game) {
    // The note's own games first: a trophies block is almost always for one.
    const options = [...games]
      .sort(
        (a, b) =>
          Number(noteGameIds.includes(b.id)) - Number(noteGameIds.includes(a.id)) ||
          a.title.localeCompare(b.title),
      )
      .map((g) => ({ value: g.id, label: g.title }));
    return (
      <div className={cn(surface, 'flex items-center gap-3')}>
        <Trophy size={18} className="shrink-0 text-accent-900" />
        <Select
          aria-label="Game for this trophies block"
          value=""
          placeholder={block.gameId ? 'Game removed — pick another' : 'Pick a game'}
          onChange={(gameId) => onChange({ gameId })}
          options={options}
          className="min-w-0 flex-1"
        />
      </div>
    );
  }

  const unlocked = game.achievementsUnlocked ?? 0;
  const total = game.achievementsTotal ?? 0;
  return (
    <div className={cn(surface, 'flex flex-col gap-3')}>
      <div className="flex items-center gap-3">
        <TrophyBadge platform={game.platform} size={20} muted={!isPerfect(game)} glow={false} />
        <PlatformIcon platform={game.platform} size={13} className="shrink-0 text-gray-700" />
        <span className="-ml-1.5 min-w-0 flex-1 truncate text-90 text-gray-700">{game.title}</span>
        <span className="tabular-nums">
          <span className={cn('text-600 font-bold leading-8', isPerfect(game) ? 'text-trophy-900' : 'text-gray-1000')}>
            {unlocked}
          </span>
          <span className="text-100 text-gray-600"> / {total}</span>
        </span>
      </div>
      <Meter value={completionPercent(game)} tone={meterTone(game)} label={`${game.title} trophies`} />
    </div>
  );
};

export const YouTubeBlock: React.FC<BlockProps<'youtube'>> = ({ block, onChange, ...handlers }) => {
  const [playingAt, setPlayingAt] = useState<number | null>(null);
  const [link, setLink] = useState('');
  const [stampTime, setStampTime] = useState('');
  const [stampLabel, setStampLabel] = useState('');
  const [adding, setAdding] = useState(false);

  if (!block.videoId) {
    const parsed = parseYouTube(link);
    return (
      <div className={cn(surface, 'flex items-center gap-3')}>
        <Play size={18} className="shrink-0 text-gray-600" />
        <AutoText
          {...handlers}
          value={link}
          onChange={(value) => {
            setLink(value);
            const hit = parseYouTube(value);
            if (hit) onChange({ videoId: hit.videoId, start: hit.start });
          }}
          placeholder="Paste a YouTube link"
          ariaLabel="YouTube link"
          className="text-100 text-gray-900"
        />
        {link && !parsed ? <span className="shrink-0 text-75 text-notice-900">Not a YouTube link</span> : null}
      </div>
    );
  }

  const play = (at?: number) => setPlayingAt(at ?? block.start ?? 0);
  const addStamp = () => {
    const t = parseTime(stampTime);
    if (t === undefined) return;
    const stamps = [...block.stamps, { t, label: stampLabel.trim() }].sort((a, b) => a.t - b.t);
    onChange({ stamps });
    setStampTime('');
    setStampLabel('');
    setAdding(false);
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="relative aspect-video w-full overflow-hidden rounded-lg bg-gray-25">
        {playingAt !== null ? (
          <iframe
            // The key restarts the player at a new time when a stamp is tapped.
            key={playingAt}
            src={youTubeEmbedUrl(block.videoId, playingAt)}
            title="YouTube video"
            className="absolute inset-0 h-full w-full"
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
          />
        ) : (
          <button
            type="button"
            onClick={() => play()}
            aria-label="Play video"
            className="group absolute inset-0 h-full w-full"
          >
            <img
              src={youTubeThumbUrl(block.videoId)}
              alt=""
              loading="lazy"
              decoding="async"
              className="absolute inset-0 h-full w-full object-cover"
            />
            <span className="absolute left-1/2 top-1/2 flex h-16 w-16 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-gray-50/80 transition-transform group-hover:scale-105">
              <Play size={24} className="ml-1 fill-gray-900 text-gray-900" />
            </span>
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {block.stamps.map((stamp, index) => (
          <span key={`${stamp.t}-${index}`} className="group flex items-center rounded-sm bg-gray-200">
            <button
              type="button"
              onClick={() => play(stamp.t)}
              className="flex h-9 items-center gap-2 pl-2.5 pr-1.5 text-75 text-gray-800 hover:text-gray-1000"
            >
              <span className="font-bold tabular-nums text-accent-900">{formatTime(stamp.t)}</span>
              {stamp.label}
            </button>
            <button
              type="button"
              aria-label={`Remove ${formatTime(stamp.t)}`}
              onClick={() => onChange({ stamps: block.stamps.filter((_, i) => i !== index) })}
              className="flex h-9 w-7 items-center justify-center text-gray-600 hover:text-negative-900"
            >
              <X size={13} />
            </button>
          </span>
        ))}
        {adding ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              addStamp();
            }}
            className="flex items-center gap-2"
          >
            <input
              autoFocus
              value={stampTime}
              onChange={(e) => setStampTime(e.target.value)}
              placeholder="3:15"
              aria-label="Time"
              className="h-9 w-16 rounded-sm bg-gray-200 px-2 text-75 text-gray-1000 outline-none focus:ring-1 focus:ring-accent-700"
            />
            <input
              value={stampLabel}
              onChange={(e) => setStampLabel(e.target.value)}
              placeholder="What happens"
              aria-label="Label"
              className="h-9 w-36 rounded-sm bg-gray-200 px-2 text-75 text-gray-1000 outline-none focus:ring-1 focus:ring-accent-700"
            />
            <button type="submit" className="h-9 rounded-sm px-2.5 text-75 font-bold text-accent-900 hover:bg-accent-700/12">
              Add
            </button>
          </form>
        ) : (
          <button
            type="button"
            aria-label="Add timestamp"
            onClick={() => setAdding(true)}
            className="flex h-9 w-9 items-center justify-center rounded-sm text-gray-700 hover:bg-gray-200"
          >
            <Plus size={16} />
          </button>
        )}
        <a
          href={youTubeWatchUrl(block.videoId, block.start)}
          target="_blank"
          rel="noreferrer"
          aria-label="Open on YouTube"
          className="ml-auto flex h-9 w-9 items-center justify-center rounded-sm text-gray-700 hover:bg-gray-200"
        >
          <ExternalLink size={15} />
        </a>
      </div>
    </div>
  );
};

export const CalloutBlock: React.FC<BlockProps<'callout'>> = ({ block, onChange, ...handlers }) => {
  const missable = block.tone === 'missable';
  const Icon = missable ? AlertTriangle : Info;
  return (
    <div
      className={cn(
        'flex items-start gap-3 rounded-lg px-4.5 py-3.5',
        missable ? 'bg-notice-100' : 'bg-accent-100',
      )}
    >
      <button
        type="button"
        onClick={() => onChange({ tone: missable ? 'info' : 'missable' })}
        aria-label={missable ? 'Missable — switch to note' : 'Note — switch to missable'}
        className="-m-2 flex h-10 w-10 shrink-0 items-center justify-center"
      >
        <Icon size={18} className={missable ? 'text-notice-900' : 'text-accent-900'} />
      </button>
      <AutoText
        {...handlers}
        value={block.text}
        onChange={(text) => onChange({ text })}
        placeholder={missable ? 'Missable' : 'Callout'}
        ariaLabel="Callout"
        className={cn('text-100 leading-6', missable ? 'text-notice-900' : 'text-gray-900')}
      />
    </div>
  );
};

export const SpoilerBlock: React.FC<BlockProps<'spoiler'>> = ({ block, onChange, ...handlers }) => {
  // Hidden again on every visit: a spoiler you once read is still a spoiler
  // for the next time you scroll past it.
  const [shown, setShown] = useState(block.text === '');
  return (
    <div className="flex items-start gap-3 rounded-lg bg-violet-100 px-4.5 py-3.5">
      <EyeOff size={18} className="mt-0.5 shrink-0 text-violet-900" />
      {shown ? (
        <AutoText
          {...handlers}
          value={block.text}
          onChange={(text) => onChange({ text })}
          placeholder="Spoiler"
          ariaLabel="Spoiler"
          className="text-100 leading-6 text-gray-900"
        />
      ) : (
        <button
          type="button"
          onClick={() => setShown(true)}
          className="min-w-0 flex-1 text-left"
          aria-label="Reveal spoiler"
        >
          <span aria-hidden className="block select-none text-100 leading-6 text-gray-800 blur-[5px]">
            {block.text}
          </span>
        </button>
      )}
      {shown && block.text ? (
        <button
          type="button"
          onClick={() => setShown(false)}
          className="h-8 shrink-0 rounded-sm px-2.5 text-75 font-bold text-violet-900 hover:bg-violet-700/16"
        >
          Hide
        </button>
      ) : null}
    </div>
  );
};

export const ToggleBlock: React.FC<BlockProps<'toggle'>> = ({ block, onChange, ...handlers }) => {
  const [open, setOpen] = useState(block.title === '' && block.text === '');
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-start gap-1.5">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-label={open ? 'Collapse' : 'Expand'}
          className="-ml-2 flex h-10 w-8 shrink-0 items-center justify-center text-gray-600 hover:text-gray-1000"
        >
          <ChevronRight size={17} className={cn('transition-transform', open && 'rotate-90')} />
        </button>
        <AutoText
          {...handlers}
          value={block.title}
          onChange={(title) => onChange({ title })}
          placeholder="Toggle"
          ariaLabel="Toggle title"
          className="pt-2 text-200 font-bold leading-6 text-gray-1000"
        />
      </div>
      {open ? (
        <AutoText
          value={block.text}
          onChange={(text) => onChange({ text })}
          placeholder="Hidden until opened"
          ariaLabel="Toggle content"
          className="pl-6.5 text-100 leading-6 text-gray-800"
        />
      ) : null}
    </div>
  );
};

export const DividerBlock: React.FC = () => <hr className="my-2 border-gray-300" />;
