import React, { createContext, useContext, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  ChevronRight,
  Database,
  Download,
  Upload,
  Check,
  RefreshCw,
  Sliders,
  Play,
  Copy,
  Code,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  LogOut,
  Loader2,
  Palette,
  ScrollText,
  X,
  CloudOff,
  Cloud,
  Volume2,
  Volume1,
  VolumeX,
} from 'lucide-react';
import { useGame, useNotes } from '../context/GameContext';
import { useSync } from '../context/SyncContext';
import { useAuth } from '../context/AuthContext';
import { clearUserCache } from '../lib/localCache';
import { Collection, HighlightStyle, Platform, UserGame, UserProfile } from '../types';
import { Note, repairNote } from '../lib/notes';
import {
  SCHEMA_OUT_OF_DATE_MESSAGE,
  SUPABASE_SCHEMA_SQL,
  isSchemaOutOfDate,
} from '../lib/db';
import { GameCatalogCard } from '../components/GameCatalogCard';
import {
  DEFAULT_PLATFORM_SORT_ORDER,
  PLATFORMS,
  describePlatformOrder,
  normalizePlatform,
} from '../lib/constants';
import { DELETE_ACCOUNT_MESSAGES, deleteAccount } from '../lib/deleteAccount';
import {
  PSN_TROPHY_SCOPE_LABELS,
  PsnTrophyScope,
  usePsnTrophyScope,
} from '../lib/psnTrophyScope';
import { migrateLegacySnapshot } from '../lib/migrateLegacyGames';
import { fileToAvatarDataUrl } from '../lib/image';
import {
  VOLUME_PREF_KEY,
  getSoundVolume,
  onSoundVolumeChange,
  playAwardSound,
  setSoundVolume,
} from '../lib/sound';
import { PLATFORM_IDS } from '../types';
import { PlatformIcon } from '../components/PlatformIcon';
import { ConnectedAccounts } from '../components/ConnectedAccounts';
import { TrophyBadge, awardNoun } from '../components/TrophyBadge';
import { isPermanentCollection } from '../lib/collections';
import {
  Button,
  Card,
  Dialog,
  Field,
  PageHeader,
  SectionHeader,
  TextInput,
} from '../components/ui';
import { cn } from '../lib/cn';
import { formatDate } from '../lib/format';
import { APP_VERSION, CHANGELOG } from '../lib/changelog';
import { useMediaQuery } from '../lib/useMediaQuery';

/** The groups the page is split into, in order — and the wide screen's nav. */
const SETTINGS_GROUPS = [
  { id: 'account', title: 'Account' },
  { id: 'connected', title: 'Connected accounts' },
  { id: 'customization', title: 'Customization' },
  { id: 'appearance', title: 'Appearance' },
  { id: 'data', title: 'Data' },
  { id: 'changelog', title: 'Changelog' },
] as const;

type SettingsGroupId = (typeof SETTINGS_GROUPS)[number]['id'];

/** Which group is open. Every layout shows one group at a time. */
const ActiveGroupContext = createContext<SettingsGroupId | null>(null);

/** One group's cards, shown while it is the open one. */
const SettingsGroup: React.FC<{ id: SettingsGroupId; children: React.ReactNode }> = ({
  id,
  children,
}) => {
  const active = useContext(ActiveGroupContext);
  if (active !== id) return null;
  return (
    <section id={`settings-${id}`} className="space-y-4">
      {children}
    </section>
  );
};

/**
 * From 1024: a 220px list of the groups beside the open one, which is held to
 * 640px. Below that: `index` (a profile card and grouped rows) until a row
 * opens a group, which then fills the page and back returns to the rows.
 *
 * `?section=<id>` opens a group by name at every width — "link it in Settings"
 * from a game's sync status lands on Connected accounts.
 */
const SettingsLayout: React.FC<{ index: React.ReactNode; children: React.ReactNode }> = ({
  index,
  children,
}) => {
  const desktop = useMediaQuery('(min-width: 64rem)');
  const [params, setParams] = useSearchParams();
  const requested = SETTINGS_GROUPS.find((group) => group.id === params.get('section'))?.id;

  if (!desktop) {
    if (!requested) return <>{index}</>;
    return <ActiveGroupContext.Provider value={requested}>{children}</ActiveGroupContext.Provider>;
  }

  const active = requested ?? 'account';
  return (
    <div className="grid grid-cols-[13.75rem_minmax(0,40rem)] items-start gap-12">
      <nav aria-label="Settings sections" className="flex flex-col gap-0.5">
        {SETTINGS_GROUPS.map((group) => {
          const selected = group.id === active;
          return (
            <button
              key={group.id}
              type="button"
              onClick={() => setParams({ section: group.id }, { replace: true })}
              aria-current={selected ? 'page' : undefined}
              className={cn(
                'flex h-10 items-center rounded-md px-3 text-left text-100 transition-colors',
                selected
                  ? 'bg-accent-200 font-bold text-accent-900'
                  : 'text-gray-800 hover:bg-white/5 hover:text-gray-1000',
              )}
            >
              <span className="min-w-0 flex-1 truncate">{group.title}</span>
            </button>
          );
        })}
      </nav>

      <ActiveGroupContext.Provider value={active}>
        <div className="min-w-0">{children}</div>
      </ActiveGroupContext.Provider>
    </div>
  );
};

/** A run of rows in one rounded box, as the phone's Settings index lists them. */
const RowGroup: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="divide-y divide-gray-200 overflow-hidden rounded-lg bg-gray-100">{children}</div>
);

const IndexRow: React.FC<{
  label: React.ReactNode;
  detail?: React.ReactNode;
  onClick: () => void;
  tone?: 'negative';
  chevron?: boolean;
}> = ({ label, detail, onClick, tone, chevron = true }) => (
  <button
    type="button"
    onClick={onClick}
    className="flex min-h-13 w-full items-center gap-3 px-4 text-left transition-colors hover:bg-white/3"
  >
    <span className={cn('min-w-0 flex-1 truncate text-100', tone === 'negative' ? 'text-negative-900' : 'text-gray-1000')}>
      {label}
    </span>
    {detail ? <span className="flex shrink-0 items-center gap-1.5 text-90 text-gray-700">{detail}</span> : null}
    {chevron ? <ChevronRight size={16} className="shrink-0 text-gray-600" /> : null}
  </button>
);

/** The profile picture, or the name's first letter. */
const Avatar: React.FC<{ profile: UserProfile; size: 'm' | 'l' }> = ({ profile, size }) => (
  <span
    className={cn(
      'flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-gray-200',
      size === 'l' ? 'h-16 w-16' : 'h-12 w-12',
    )}
  >
    {profile.avatarUrl ? (
      <img src={profile.avatarUrl} alt="" className="h-full w-full object-cover" />
    ) : (
      <span className={cn('font-bold text-gray-800', size === 'l' ? 'text-500' : 'text-150')}>
        {(profile.username || 'P').charAt(0).toUpperCase()}
      </span>
    )}
  </span>
);

/** Speaker icon matching the level, the way a system volume control does. */
const VolumeIcon: React.FC<{ volume: number }> = ({ volume }) => {
  if (volume === 0) return <VolumeX size={16} className="shrink-0 text-gray-600" />;
  if (volume < 0.5) return <Volume1 size={16} className="shrink-0 text-trophy-900" />;
  return <Volume2 size={16} className="shrink-0 text-trophy-900" />;
};

/** A parsed backup, held until the restore is confirmed. */
interface PendingRestore {
  games: UserGame[];
  collections: Collection[];
  profile?: UserProfile;
  /** Undefined: the backup has no notes, and the current ones are kept. */
  notes?: Note[];
  /** Games on platforms this app no longer has, left out. */
  dropped: number;
}

/** Notes out of a backup, or undefined when the backup predates them. */
const readNotes = (raw: unknown): Note[] | undefined =>
  Array.isArray(raw) ? raw.map(repairNote).filter((n): n is Note => n !== null) : undefined;

export const SettingsView: React.FC = () => {
  const {
    games,
    collections,
    profile,
    updateProfile,
    sidebarConfig,
    updateSidebarConfig,
    replaceAll,
    refresh,
    loading,
    isOnline,
    pendingWrites,
    lastSyncedAt,
    platformAccounts,
  } = useGame();
  const { notes } = useNotes();
  const { user, signOut } = useAuth();

  const [usernameInput, setUsernameInput] = useState(profile.username || '');
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const [savedProfile, setSavedProfile] = useState(false);
  const [importStatus, setImportStatus] = useState<string | null>(null);
  /** A backup read and checked, waiting for "Replace" in the confirm dialog. */
  const [pendingRestore, setPendingRestore] = useState<PendingRestore | null>(null);
  const [restoring, setRestoring] = useState(false);
  const [trophyScope, setTrophyScope] = usePsnTrophyScope();
  const { syncEverything } = useSync();
  const desktop = useMediaQuery('(min-width: 64rem)');
  const [, setParams] = useSearchParams();
  /** Opens a group from the phone's rows, as a step back can undo. */
  const openGroup = (id: SettingsGroupId) => setParams({ section: id });
  // Which option the sync now under way was started for, so only that button
  // shows the spinner rather than both of them at once.
  const [scopeSyncing, setScopeSyncing] = useState<PsnTrophyScope | null>(null);
  const [showSqlSchema, setShowSqlSchema] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [copiedSql, setCopiedSql] = useState(false);
  // Mirrors the stored level so the slider and the preview stay in step; the
  // sound module remains the source of truth for playback, and tells this back
  // whenever the level changes.
  const [soundVolume, setSoundVolumeState] = useState(getSoundVolume);
  useEffect(() => onSoundVolumeChange(setSoundVolumeState), []);

  const platformOrder = profile.platformOrder?.length
    ? profile.platformOrder
    : DEFAULT_PLATFORM_SORT_ORDER;

  /* -- Account ----------------------------------------------------------- */

  const handleSaveAccount = (e: React.FormEvent) => {
    e.preventDefault();
    updateProfile({ username: usernameInput.trim() || 'Player' });
    setSavedProfile(true);
    setTimeout(() => setSavedProfile(false), 2000);
  };

  const handleAvatarFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setAvatarError(null);
    try {
      updateProfile({ avatarUrl: await fileToAvatarDataUrl(file) });
    } catch (err) {
      setAvatarError(err instanceof Error ? err.message : 'Could not use that image.');
    }
  };

  const handleSignOut = async () => {
    if (user?.id) clearUserCache(user.id);
    await signOut();
  };

  /* -- Delete account ----------------------------------------------------- */

  /**
   * Armed only once the account's own address has been typed back.
   *
   * Case and surrounding space are forgiven — the point is that you read which
   * account this is, not that you can type accurately.
   */
  const deleteArmed =
    Boolean(user?.email) &&
    deleteConfirmText.trim().toLowerCase() === user!.email!.trim().toLowerCase();

  const handleDeleteAccount = async () => {
    if (!deleteArmed || deleting) return;
    setDeleting(true);
    setDeleteError(null);

    const failure = await deleteAccount();
    if (failure) {
      setDeleteError(DELETE_ACCOUNT_MESSAGES[failure]);
      setDeleting(false);
      return;
    }

    // The same two steps signing out takes, in the same order: the local copy
    // goes first, so a browser that somehow keeps the session cannot repaint a
    // library whose account no longer exists.
    if (user?.id) clearUserCache(user.id);
    await signOut();
  };

  /* -- Platform order ----------------------------------------------------- */

  const movePlatform = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= platformOrder.length) return;

    const next: Platform[] = [...platformOrder];
    [next[index], next[target]] = [next[target], next[index]];
    updateProfile({ platformOrder: next });
  };

  /* -- Backup ------------------------------------------------------------- */

  const handleExport = () => {
    // Platform sign-ins are not in here: they live in platform_accounts, not
    // the profile, and a backup file is no place for a token. The navigation
    // settings are — they are the profile's sidebarConfig.
    const payload = {
      profile,
      collections,
      games,
      notes,
      exportedAt: new Date().toISOString(),
      // 4: games carry their shelf as collection membership and no longer have
      // a `status` field. An import checks this to know whether to translate.
      // 5: added `camoGames`, the Call of Duty tracker.
      // 6: the tracker is gone (an older backup's `camoGames` is ignored on
      // restore) and `notes` arrive. A backup without notes keeps the current
      // ones.
      version: '6.0.0',
    };
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }),
    );
    const a = document.createElement('a');
    a.href = url;
    a.download = `trophy-tracker-backup-${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const json = JSON.parse(event.target?.result as string);
        if (!Array.isArray(json.games)) {
          setImportStatus('That file does not look like a Trophy Tracker backup.');
          return;
        }

        // Backups from older versions may hold platforms this app dropped.
        const kept = json.games
          .map((g: Record<string, unknown>) => ({
            ...g,
            platform: normalizePlatform(g.platform),
            updatedAt: g.updatedAt ?? new Date().toISOString(),
          }))
          .filter((g: { platform: Platform | null }) => g.platform !== null);

        const dropped = json.games.length - kept.length;

        // A 3.x backup files every game by a `status` field this app no longer
        // has. Restoring one untranslated would leave the whole library
        // unshelved, so it is moved onto collections on the way in.
        const migrated = migrateLegacySnapshot(
          kept,
          Array.isArray(json.collections) ? json.collections : collections,
        );

        // Nothing is replaced yet: the dialog shows what would change first.
        setImportStatus(null);
        setPendingRestore({
          games: migrated.games,
          collections: migrated.collections,
          profile: json.profile && typeof json.profile === 'object' ? json.profile : undefined,
          notes: readNotes(json.notes),
          dropped,
        });
      } catch {
        setImportStatus('Could not parse that JSON file.');
      }
    };
    reader.readAsText(file);
  };

  const confirmRestore = async () => {
    if (!pendingRestore) return;
    const { dropped, ...snapshot } = pendingRestore;
    setRestoring(true);
    await replaceAll(snapshot);
    setRestoring(false);
    setPendingRestore(null);
    setImportStatus(
      dropped > 0
        ? `Restored ${snapshot.games.length} ${snapshot.games.length === 1 ? 'game' : 'games'}. ${dropped} on unsupported platforms ${dropped === 1 ? 'was' : 'were'} skipped.`
        : `Restored ${snapshot.games.length} ${snapshot.games.length === 1 ? 'game' : 'games'}.`,
    );
  };

  const listCount = (list: Collection[]) => list.filter((c) => !isPermanentCollection(c.id)).length;
  /** Orange where the backup holds fewer than you have now: that is what you would lose. */
  const fewer = (backup: number, now: number) => (backup < now ? 'text-notice-900' : 'text-gray-1000');

  return (
    <div className="mx-auto max-w-[1760px] space-y-8 pb-10">
      {desktop ? <PageHeader title="Settings" /> : null}

      <SettingsLayout
        index={
          <div className="space-y-5">
            <button
              type="button"
              onClick={() => openGroup('account')}
              className="flex w-full items-center gap-4 rounded-lg bg-gray-100 px-4 py-4 text-left transition-colors hover:bg-gray-200"
            >
              <Avatar profile={profile} size="m" />
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="truncate text-150 font-bold text-gray-1000">
                  {profile.username || 'Player'}
                </span>
                <span className="truncate text-90 text-gray-700">{user?.email ?? 'Signed in'}</span>
              </span>
              <ChevronRight size={16} className="shrink-0 text-gray-600" />
            </button>

            <RowGroup>
              <IndexRow
                label="Connected accounts"
                detail={
                  platformAccounts?.steamId || platformAccounts?.psnOnlineId ? (
                    <>
                      {platformAccounts.steamId ? <PlatformIcon platform="steam" size={14} /> : null}
                      {platformAccounts.psnOnlineId ? <PlatformIcon platform="ps5" size={14} /> : null}
                      {platformAccounts.steamId && platformAccounts.psnOnlineId
                        ? 'Both'
                        : platformAccounts.steamId
                          ? 'Steam'
                          : 'PlayStation'}
                    </>
                  ) : undefined
                }
                onClick={() => openGroup('connected')}
              />
              <IndexRow label="Customization" onClick={() => openGroup('customization')} />
              <IndexRow label="Appearance" onClick={() => openGroup('appearance')} />
            </RowGroup>

            <RowGroup>
              <IndexRow
                label="Cloud storage"
                chevron={false}
                detail={
                  <span
                    className={cn(
                      'flex items-center gap-1.5',
                      !isOnline ? 'text-notice-900' : pendingWrites > 0 ? 'text-accent-900' : 'text-positive-900',
                    )}
                  >
                    <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-current" />
                    {!isOnline ? 'Offline' : pendingWrites > 0 ? `${pendingWrites} pending` : 'Connected'}
                  </span>
                }
                onClick={() => openGroup('data')}
              />
              <IndexRow label="Backup & restore" onClick={() => openGroup('data')} />
              <IndexRow label="Changelog" detail={APP_VERSION} onClick={() => openGroup('changelog')} />
            </RowGroup>

            <RowGroup>
              <IndexRow label="Sign out" chevron={false} onClick={handleSignOut} />
              <IndexRow
                label="Delete account"
                tone="negative"
                chevron={false}
                onClick={() => openGroup('account')}
              />
            </RowGroup>
          </div>
        }
      >

      <SettingsGroup id="account">
      {/* Account ------------------------------------------------------------ */}
      <div className="flex flex-wrap items-center gap-4">
        <Avatar profile={profile} size="l" />
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <p className="truncate text-500 font-bold text-gray-1000">{profile.username || 'Player'}</p>
          <p className="truncate text-90 text-gray-700">{user?.email ?? 'Signed in'}</p>
        </div>
        <div className="flex items-center gap-2">
          {profile.avatarUrl ? (
            <Button buttonStyle="subtle" variant="negative" size="m" onClick={() => updateProfile({ avatarUrl: undefined })}>
              <X size={13} />
              Remove
            </Button>
          ) : null}
          <label className="inline-flex h-8 cursor-pointer items-center gap-2 rounded-sm bg-gray-200 px-4 text-100 font-bold text-gray-900 transition-colors hover:bg-gray-300">
            <Upload size={13} />
            <span>Upload image</span>
            <input type="file" accept="image/*" onChange={handleAvatarFile} className="hidden" />
          </label>
        </div>
      </div>
      {avatarError ? <p className="text-75 text-negative-900">{avatarError}</p> : null}

      <form onSubmit={handleSaveAccount} className="flex items-end gap-3 pt-2">
        <Field label="Display name" className="min-w-0 flex-1">
          {(props) => (
            <TextInput
              {...props}
              value={usernameInput}
              onChange={(e) => setUsernameInput(e.target.value)}
              placeholder="Player"
            />
          )}
        </Field>
        <Button type="submit" variant="accent" size="l">
          {savedProfile ? <Check size={14} /> : null}
          {savedProfile ? 'Saved' : 'Save'}
        </Button>
      </form>

      <div className="flex items-center gap-4 border-y border-gray-200 py-4">
        <div className="min-w-0 flex-1">
          <p className="text-100 font-bold text-gray-1000">Sign out</p>
          <p className="truncate text-75 text-gray-600">Signed in as {user?.email ?? 'you'}</p>
        </div>
        <Button size="m" onClick={handleSignOut}>
          <LogOut size={13} />
          Sign out
        </Button>
      </div>

      {/* Delete account ---------------------------------------------------- */}
      <div className="space-y-3 rounded-lg border border-negative-700/40 bg-negative-100 px-5 py-5">
        <h2 className="text-150 font-bold text-negative-900">Delete account</h2>
        {deleteError ? (
          <p role="alert" className="text-75 font-semibold text-negative-900">
            {deleteError}
          </p>
        ) : null}
        {/* Typing the address is the point: a Delete button one click from a
            Cancel button is not a decision, it is a slip waiting to happen. */}
        <div className="flex items-end gap-3">
          <Field label="Type your email to confirm" className="min-w-0 flex-1">
            {(props) => (
              <TextInput
                {...props}
                value={deleteConfirmText}
                onChange={(e) => setDeleteConfirmText(e.target.value)}
                placeholder={user?.email ?? ''}
                autoComplete="off"
                spellCheck={false}
              />
            )}
          </Field>
          <Button variant="negative" size="l" disabled={!deleteArmed || deleting} onClick={handleDeleteAccount}>
            {deleting ? <Loader2 size={14} className="animate-spin" /> : null}
            {deleting ? 'Deleting…' : 'Delete'}
          </Button>
        </div>
      </div>
      </SettingsGroup>

      <SettingsGroup id="connected">
      {/* Connected accounts -------------------------------------------------- */}
      <ConnectedAccounts />

      {/* PlayStation trophy scope ------------------------------------------- */}
      <Card className="space-y-4">
        <SectionHeader
          icon={<TrophyBadge platform="ps5" size={18} />}
          title="PlayStation trophy counts"
          description="Trophy groups counted"
          iconClassName="bg-playstation-700/15"
        />

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {(Object.keys(PSN_TROPHY_SCOPE_LABELS) as PsnTrophyScope[]).map((option) => {
            const selected = trophyScope === option;
            return (
              <button
                key={option}
                type="button"
                disabled={scopeSyncing !== null}
                onClick={async () => {
                  if (option === trophyScope || scopeSyncing) return;
                  setTrophyScope(option);
                  // Straight away, rather than waiting for the next timed
                  // pass: a setting that appears to do nothing for ten minutes
                  // reads as a setting that does not work. Awaited so the
                  // button can say it is working — re-reading a whole PSN
                  // library is seconds of silence otherwise.
                  setScopeSyncing(option);
                  try {
                    await syncEverything();
                  } finally {
                    setScopeSyncing(null);
                  }
                }}
                aria-pressed={selected}
                className={cn(
                  'flex items-center gap-2 rounded-md border p-3 text-left transition-colors',
                  selected
                    ? 'border-accent-700/60 bg-accent-700/16'
                    : 'border-gray-300 bg-black/25 hover:border-gray-400 hover:bg-black/40',
                  scopeSyncing !== null && 'opacity-60',
                )}
              >
                {scopeSyncing === option ? (
                  <Loader2 size={15} className="shrink-0 animate-spin text-accent-900" />
                ) : null}
                <span className="block text-100 font-semibold text-gray-1000">
                  {PSN_TROPHY_SCOPE_LABELS[option]}
                </span>
              </button>
            );
          })}
        </div>

      </Card>
      </SettingsGroup>

      <SettingsGroup id="customization">
      {/* Platform order ------------------------------------------------------ */}
      <Card className="space-y-4">
        <SectionHeader
          icon={<Sliders size={18} />}
          title="Platform order"
          description={describePlatformOrder(platformOrder)}
          iconClassName="bg-gray-200 text-gray-800"
          action={
            platformOrder.join() !== DEFAULT_PLATFORM_SORT_ORDER.join() ? (
              <Button
                variant="secondary"
                buttonStyle="outline"
                size="s"
                onClick={() => updateProfile({ platformOrder: DEFAULT_PLATFORM_SORT_ORDER })}
              >
                <RotateCcw size={13} />
                Reset
              </Button>
            ) : null
          }
        />

        <div className="space-y-2">
          {platformOrder.map((platform, index) => (
            <div
              key={platform}
              className="flex items-center gap-3 panel-inset rounded-md p-2.5"
            >
              <span className="w-6 text-center text-75 font-bold text-gray-600">#{index + 1}</span>
              <div
                className="flex h-8 w-8 items-center justify-center rounded-sm"
                style={{ color: PLATFORMS[platform]?.color }}
              >
                <PlatformIcon platform={platform} size={18} />
              </div>
              <span className="flex-1 text-100 text-gray-900">{PLATFORMS[platform]?.name}</span>
              <div className="flex gap-1">
                <Button
                  size="s"
                  iconOnly
                  variant="secondary"
                  buttonStyle="outline"
                  disabled={index === 0}
                  onClick={() => movePlatform(index, -1)}
                  aria-label={`Move ${PLATFORMS[platform]?.name} up`}
                >
                  <ChevronUp size={14} />
                </Button>
                <Button
                  size="s"
                  iconOnly
                  variant="secondary"
                  buttonStyle="outline"
                  disabled={index === platformOrder.length - 1}
                  onClick={() => movePlatform(index, 1)}
                  aria-label={`Move ${PLATFORMS[platform]?.name} down`}
                >
                  <ChevronDown size={14} />
                </Button>
              </div>
            </div>
          ))}
        </div>
      </Card>

      </SettingsGroup>

      <SettingsGroup id="appearance">
      {/* Card highlight ------------------------------------------------------ */}
      <Card className="space-y-4">
        <SectionHeader
          icon={<Palette size={18} />}
          title="Card highlight"
          description="Card highlights"
          iconClassName="bg-accent-700/16 text-accent-900"
        />

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {(
            [
              {
                id: 'stroke',
                name: 'Stroke',
                hint: 'A coloured outline around the card',
                swatch: 'border-2 border-trophy-700 bg-gray-100',
              },
              {
                id: 'fill',
                name: 'Filled',
                hint: 'The whole card tinted in the status colour',
                swatch: 'border border-trophy-700/40 bg-trophy-100',
              },
            ] as { id: HighlightStyle; name: string; hint: string; swatch: string }[]
          ).map((option) => {
            const selected = (profile.highlightStyle ?? 'stroke') === option.id;
            return (
              <button
                key={option.id}
                type="button"
                onClick={() => updateProfile({ highlightStyle: option.id })}
                aria-pressed={selected}
                className={cn(
                  'flex items-center gap-3 rounded-md border p-3 text-left transition-colors',
                  selected
                    ? 'border-accent-700/60 bg-accent-700/16'
                    : 'border-gray-300 bg-black/25 hover:border-gray-400 hover:bg-black/40',
                )}
              >
                <span className={cn('h-10 w-14 shrink-0 rounded-sm', option.swatch)} />
                <span className="min-w-0">
                  <span className="block text-100 font-semibold text-gray-1000">{option.name}</span>
                  <span className="block text-50 text-gray-700">{option.hint}</span>
                </span>
              </button>
            );
          })}
        </div>
      </Card>

      {/* Completion sounds --------------------------------------------------- */}
      <Card className="space-y-4">
        <SectionHeader
          icon={<Volume2 size={18} />}
          title="Completion sounds"
          description="Plays at 100%"
          iconClassName="bg-trophy-700/16 text-trophy-900"
        />

        <Field
          label="Volume"
          description={
            soundVolume === 0
              ? 'Silent — no sound plays on completion.'
              : 'Stored on this device, so your phone and desktop can differ.'
          }
        >
          {(props) => (
            <div className="flex items-center gap-3">
              <VolumeIcon volume={soundVolume} />
              <input
                {...props}
                type="range"
                min={0}
                max={100}
                step={5}
                value={Math.round(soundVolume * 100)}
                onChange={(e) => {
                  const next = Number(e.target.value) / 100;
                  setSoundVolumeState(next);
                  setSoundVolume(next);
                  // Also kept on the profile, so the level survives a browser
                  // that clears site data — and so a new device starts where
                  // this one left off rather than back at the default.
                  updateSidebarConfig({
                    prefs: { ...(sidebarConfig.prefs ?? {}), [VOLUME_PREF_KEY]: next },
                  });
                }}
                aria-label="Completion sound volume"
                className="h-1.5 min-w-32 flex-1 cursor-pointer appearance-none rounded-full"
                style={{
                  accentColor: 'var(--color-trophy-700)',
                  background: `linear-gradient(90deg, var(--color-trophy-700) ${soundVolume * 100}%, var(--color-gray-300) ${soundVolume * 100}%)`,
                }}
              />
              <span className="w-10 shrink-0 text-right text-75 font-bold tabular-nums text-gray-900">
                {Math.round(soundVolume * 100)}
              </span>
            </div>
          )}
        </Field>

        {/* One preview per platform, since each has its own sound and the point
            of a preview is to hear the one you are setting the level for. */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {PLATFORM_IDS.map((platform) => (
            <div key={platform} className="panel-inset flex items-center gap-3 rounded-md p-3">
              <TrophyBadge platform={platform} size={26} />
              <div className="min-w-0 flex-1">
                <div className="truncate text-100 font-semibold text-gray-1000">
                  {PLATFORMS[platform].name}
                </div>
                <div className="truncate text-50 text-gray-600">
                  {awardNoun(platform) === 'Trophies' ? 'Platinum trophy' : 'Perfect game'}
                </div>
              </div>
              <Button
                variant="secondary"
                buttonStyle="outline"
                size="s"
                onClick={() => playAwardSound(platform)}
                disabled={soundVolume === 0}
                title={
                  soundVolume === 0
                    ? 'Raise the volume to hear the preview'
                    : `Play the ${PLATFORMS[platform].name} sound`
                }
              >
                <Play size={13} />
                Preview
              </Button>
            </div>
          ))}
        </div>
      </Card>
      </SettingsGroup>

      <SettingsGroup id="data">
      {/* Cloud --------------------------------------------------------------- */}
      <Card className="space-y-4">
        <SectionHeader
          icon={<Database size={18} />}
          title="Cloud storage"
          description="Supabase"
          iconClassName="bg-positive-700/16 text-positive-900"
          action={
            <span
              className={cn(
                'inline-flex h-7 items-center gap-1.5 rounded-full border px-3 text-75 font-semibold',
                !isOnline
                  ? 'border-notice-700/60 bg-notice-700/16 text-notice-900'
                  : pendingWrites > 0
                    ? 'border-accent-700/45 bg-accent-700/16 text-accent-900'
                    : 'border-positive-700/60 bg-positive-700/16 text-positive-900',
              )}
            >
              {isOnline ? <Cloud size={13} /> : <CloudOff size={13} />}
              {!isOnline ? 'Offline' : pendingWrites > 0 ? `${pendingWrites} pending` : 'Synced'}
            </span>
          }
        />

        {/* Only once a write has actually been refused, so it states a fact
            rather than warning about a maybe — and it sits here because the
            button that fixes it is two lines below. */}
        {isSchemaOutOfDate() ? (
          <p className="rounded-md border border-notice-700/50 bg-notice-700/12 p-3 text-50 font-semibold text-notice-900">
            {SCHEMA_OUT_OF_DATE_MESSAGE}
          </p>
        ) : null}

        {lastSyncedAt ? (
          <p className="text-75 text-gray-700">
            Last saved {new Date(lastSyncedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </p>
        ) : null}

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" onClick={refresh} disabled={loading}>
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            <span>Reload from cloud</span>
          </Button>

          <Button
            variant="secondary"
            buttonStyle="outline"
            onClick={() => {
              navigator.clipboard.writeText(SUPABASE_SCHEMA_SQL);
              setCopiedSql(true);
              setTimeout(() => setCopiedSql(false), 2000);
            }}
          >
            {copiedSql ? <Check size={14} className="text-positive-900" /> : <Copy size={14} />}
            <span>{copiedSql ? 'Schema copied' : 'Copy schema SQL'}</span>
          </Button>

          <Button buttonStyle="subtle" onClick={() => setShowSqlSchema(!showSqlSchema)}>
            <Code size={14} />
            <span>{showSqlSchema ? 'Hide SQL' : 'View SQL'}</span>
            {showSqlSchema ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </Button>
        </div>

        {showSqlSchema && (
          <pre className="max-h-72 overflow-auto rounded-md border border-gray-200 bg-gray-25 p-4 text-75 leading-relaxed text-gray-800">
            {SUPABASE_SCHEMA_SQL}
          </pre>
        )}
      </Card>

      {/* Catalog ------------------------------------------------------------- */}
      <GameCatalogCard />

      {/* Backup -------------------------------------------------------------- */}
      <Card className="space-y-4">
        <SectionHeader
          icon={<Download size={18} />}
          title="Backup & restore"
          description="JSON export and import"
          iconClassName="bg-gray-200 text-gray-800"
        />

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" onClick={handleExport}>
            <Download size={14} />
            <span>Export JSON</span>
          </Button>

          <label className="inline-flex h-8 cursor-pointer items-center gap-2 rounded-sm bg-gray-200 px-4 text-100 font-semibold text-gray-900 transition-colors hover:bg-gray-300">
            <Upload size={14} />
            <span>Restore backup</span>
            <input type="file" accept=".json" onChange={handleImport} className="hidden" />
          </label>
        </div>

        <div className="space-y-1 text-75 text-gray-700">
          <p>Includes your games, lists, Call of Duty tracker, profile and settings.</p>
          <p className="text-gray-600">Not included: platform sign-ins.</p>
        </div>

        {importStatus && <p className="text-75 font-semibold text-positive-900">{importStatus}</p>}
      </Card>

      {/* Restore asks first: what is here now against what the backup holds,
          and a way to keep a copy of the former before it goes. */}
      <Dialog
        isOpen={pendingRestore !== null}
        onClose={() => !restoring && setPendingRestore(null)}
        title="Replace everything with this backup?"
        icon={<RotateCcw size={17} className="text-notice-900" />}
        footer={
          // A phone: Export across the top, Cancel and Replace sharing the row
          // under it at equal width. Wider: one row, Export apart on the left.
          <div className="grid w-full grid-cols-2 gap-2 md:flex md:justify-end">
            <Button size="l" buttonStyle="outline" onClick={handleExport} className="col-span-2 md:mr-auto">
              <Download size={14} />
              Export current first
            </Button>
            <Button size="l" disabled={restoring} onClick={() => setPendingRestore(null)}>
              Cancel
            </Button>
            <Button size="l" variant="negative" disabled={restoring} onClick={confirmRestore}>
              {restoring ? <Loader2 size={14} className="animate-spin" /> : null}
              Replace
            </Button>
          </div>
        }
      >
        {pendingRestore ? (
          <div className="space-y-4">
            <table className="w-full text-100 tabular-nums">
              <thead>
                <tr className="text-left">
                  <th className="eyebrow pb-2 font-normal text-gray-600" scope="col">
                    <span className="sr-only">What</span>
                  </th>
                  <th className="eyebrow pb-2 text-right text-gray-600" scope="col">Now</th>
                  <th className="eyebrow pb-2 text-right text-gray-600" scope="col">Backup</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                <tr>
                  <th scope="row" className="py-2 text-left font-semibold text-gray-800">Games</th>
                  <td className="py-2 text-right text-gray-900">{games.length}</td>
                  <td className={cn('py-2 text-right font-bold', fewer(pendingRestore.games.length, games.length))}>{pendingRestore.games.length}</td>
                </tr>
                <tr>
                  <th scope="row" className="py-2 text-left font-semibold text-gray-800">Folders</th>
                  <td className="py-2 text-right text-gray-900">{listCount(collections)}</td>
                  <td className={cn('py-2 text-right font-bold', fewer(listCount(pendingRestore.collections), listCount(collections)))}>{listCount(pendingRestore.collections)}</td>
                </tr>
                <tr>
                  <th scope="row" className="py-2 text-left font-semibold text-gray-800">Notes</th>
                  <td className="py-2 text-right text-gray-900">{notes.length}</td>
                  <td
                    className={cn(
                      'py-2 text-right font-bold',
                      pendingRestore.notes ? fewer(pendingRestore.notes.length, notes.length) : 'text-gray-1000',
                    )}
                  >
                    {pendingRestore.notes ? pendingRestore.notes.length : 'Kept'}
                  </td>
                </tr>
              </tbody>
            </table>
            <p className="rounded-md border border-negative-700/45 bg-negative-700/10 p-3 text-75 font-semibold text-negative-900">
              {pendingRestore.notes
                ? 'Your games, folders, notes, profile and settings are replaced by the backup’s. This can’t be undone.'
                : 'Your games, folders, profile and settings are replaced by the backup’s. It has no notes, so yours are kept. This can’t be undone.'}
            </p>
            {pendingRestore.dropped > 0 ? (
              <p className="text-75 text-gray-600">
                {pendingRestore.dropped} {pendingRestore.dropped === 1 ? 'game' : 'games'} on platforms this app
                no longer supports will be skipped.
              </p>
            ) : null}
          </div>
        ) : null}
      </Dialog>
      </SettingsGroup>

      <SettingsGroup id="changelog">
      {/* Changelog ---------------------------------------------------------- */}
      <Card className="space-y-5">
        <SectionHeader
          icon={<ScrollText size={18} />}
          title={`Version ${APP_VERSION}`}
        />

        <ol className="space-y-5">
          {CHANGELOG.map((entry, index) => (
            <li key={entry.version} className="space-y-2">
              <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                <span
                  className={cn(
                    'inline-flex h-5.5 items-center rounded-full border px-2.25 text-75 font-bold tabular-nums',
                    index === 0
                      ? 'border-accent-700/45 bg-accent-700/16 text-accent-900'
                      : 'border-gray-300 text-gray-700',
                  )}
                >
                  {entry.version}
                </span>
                <h3 className="text-90 font-bold text-gray-1000">{entry.title}</h3>
                <time className="text-75 tabular-nums text-gray-600" dateTime={entry.date}>
                  {formatDate(`${entry.date}T12:00:00`)}
                </time>
              </div>
              <ul className="list-disc space-y-1 pl-5 text-75 leading-relaxed text-gray-700 marker:text-gray-500">
                {entry.changes.map((change) => (
                  <li key={change}>{change}</li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
      </Card>
      </SettingsGroup>
      </SettingsLayout>
    </div>
  );
};
