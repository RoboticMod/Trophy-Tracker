import React, { useEffect, useRef, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { useGame, useNotes } from '../context/GameContext';
import { COLLECTION_COLORS, DEFAULT_COLLECTION_COLOR } from '../lib/constants';
import { isPermanentCollection } from '../lib/collections';
import { Collection } from '../types';
import { Button, Dialog, Field, TextInput } from './ui';
import { cn } from '../lib/cn';

/**
 * Folders are ordinary collections: a game can be in any number of them, and
 * so can a note. Created from the "+" menu, edited from Library when one is
 * open. The four shelves are not folders and are never offered here.
 */

/** The palette a folder's dot is picked from. Never gold: gold is 100%. */
const ColourSwatches: React.FC<{ value: string; onChange: (color: string) => void }> = ({
  value,
  onChange,
}) => (
  <fieldset>
    <legend className="eyebrow mb-2.5 text-gray-700">Colour</legend>
    <div className="flex flex-wrap gap-3 px-1">
      {COLLECTION_COLORS.map((preset) => (
        <button
          key={preset}
          type="button"
          onClick={() => onChange(preset)}
          // The chosen one wears a ring in its own colour, a gap of the dialog
          // between: colour is the thing being chosen, so nothing else is drawn.
          style={{
            backgroundColor: preset,
            boxShadow:
              value === preset ? `0 0 0 2px var(--color-gray-100), 0 0 0 4px ${preset}` : undefined,
          }}
          aria-label={`Use colour ${preset}`}
          aria-pressed={value === preset}
          className={cn(
            'h-6 w-6 rounded-full transition-opacity',
            value === preset ? '' : 'opacity-85 hover:opacity-100',
          )}
        />
      ))}
    </div>
  </fieldset>
);

export const NewFolderDialog: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  onCreated?: (folder: Collection) => void;
}> = ({ isOpen, onClose, onCreated }) => {
  const { createCollection } = useGame();
  const [name, setName] = useState('');
  const [color, setColor] = useState(DEFAULT_COLLECTION_COLOR);
  const nameRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    setName('');
    setColor(DEFAULT_COLLECTION_COLOR);
  }, [isOpen]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const folder = createCollection(name.trim(), undefined, color);
    onClose();
    onCreated?.(folder);
  };

  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      title="New folder"
      initialFocusRef={nameRef}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" form="new-folder" variant="accent" disabled={!name.trim()}>
            Create
          </Button>
        </>
      }
    >
      <form id="new-folder" onSubmit={submit} className="space-y-4">
        <Field label="Name">
          {(props) => (
            <TextInput
              {...props}
              ref={nameRef}
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Soulslikes, challenge runs…"
            />
          )}
        </Field>
        <ColourSwatches value={color} onChange={setColor} />
      </form>
    </Dialog>
  );
};

/**
 * A folder's name and colour, and deleting it. Deleting asks first and says
 * what it costs: nothing, since its games and notes stay where they are.
 */
export const FolderEditDialog: React.FC<{
  folder: Collection | null;
  isOpen: boolean;
  onClose: () => void;
  onDeleted?: () => void;
}> = ({ folder, isOpen, onClose, onDeleted }) => {
  const { updateCollection, deleteCollection, games } = useGame();
  const { notes } = useNotes();
  const [name, setName] = useState('');
  const [color, setColor] = useState(DEFAULT_COLLECTION_COLOR);
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    if (!isOpen || !folder) return;
    setName(folder.name);
    setColor(folder.color || DEFAULT_COLLECTION_COLOR);
    setConfirming(false);
  }, [isOpen, folder]);

  if (!folder) return null;
  const permanent = isPermanentCollection(folder.id);
  const gameCount = games.filter((g) => g.collections?.includes(folder.id)).length;
  const noteCount = notes.filter((n) => n.collectionIds.includes(folder.id)).length;

  const save = () => {
    const next = name.trim();
    const changes: Partial<Collection> = {};
    if (next && next !== folder.name) changes.name = next;
    if (!permanent && color !== (folder.color || DEFAULT_COLLECTION_COLOR)) changes.color = color;
    if (Object.keys(changes).length > 0) updateCollection(folder.id, changes);
    onClose();
  };

  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      title={permanent ? 'Rename shelf' : 'Edit folder'}
      footer={
        <div className="flex w-full items-center gap-2">
          {permanent ? null : confirming ? (
            <>
              <Button
                variant="negative"
                onClick={() => {
                  deleteCollection(folder.id);
                  onClose();
                  onDeleted?.();
                }}
              >
                Delete
              </Button>
              <Button buttonStyle="subtle" onClick={() => setConfirming(false)}>
                Keep
              </Button>
            </>
          ) : (
            <Button variant="negative" buttonStyle="subtle" className="-ml-3" onClick={() => setConfirming(true)}>
              <Trash2 size={13} />
              Delete folder
            </Button>
          )}
          <span className="flex-1" />
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="accent" onClick={save}>
            Save
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <Field label="Name">
          {(props) => (
            <TextInput {...props} value={name} onChange={(e) => setName(e.target.value)} />
          )}
        </Field>
        {permanent ? null : (
          <ColourSwatches value={color} onChange={setColor} />
        )}
        {permanent ? null : (
          <p className="text-90 tabular-nums text-gray-600">
            {gameCount} {gameCount === 1 ? 'game' : 'games'} · {noteCount} {noteCount === 1 ? 'note' : 'notes'}
          </p>
        )}
        {confirming ? (
          <p className="rounded-md border border-negative-700/45 bg-negative-700/10 p-3 text-75 font-semibold text-negative-900">
            Delete “{folder.name}”? Its {gameCount} {gameCount === 1 ? 'game' : 'games'} and {noteCount}{' '}
            {noteCount === 1 ? 'note' : 'notes'} stay.
          </p>
        ) : null}
      </div>
    </Dialog>
  );
};
