import React from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { LibraryBrowser } from '../components/LibraryBrowser';
import { listFromParam } from '../lib/collections';
import { ListView } from './ListView';

/**
 * Library: every game as rows beside the game page, or — when `?list=` names a
 * shelf, a folder or `unshelved` — that list's own page.
 */
export const LibraryView: React.FC = () => {
  const { gameId } = useParams();
  const [params] = useSearchParams();
  const list = listFromParam(params.get('list'));
  if (list && !gameId) return <ListView list={list} />;
  return <LibraryBrowser gameId={gameId} />;
};
