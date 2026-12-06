import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  fetchCloudLibrary,
  type CloudLibraryItem,
  type LibraryKind
} from '../../utils/templateService';

export function formatCloudBytes(bytes?: number): string {
  if (!bytes) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/**
 * Shared state and dialog lifecycle hook for Cloud Library modals.
 * Caches fetched catalogs per kind, handles search/category filtering,
 * and manages native <dialog> showModal()/close() transitions.
 */
export function useCloudCatalog(
  open: boolean,
  activeKind: LibraryKind,
  signalingRelayUrl?: string
) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [itemsByKind, setItemsByKind] = useState<Partial<Record<LibraryKind, CloudLibraryItem[]>>>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      setNotice(null);
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  const loadKind = useCallback(
    async (kind: LibraryKind, force = false) => {
      if (!force && itemsByKind[kind]) return;
      setLoading(true);
      setError(null);
      try {
        const items = await fetchCloudLibrary(signalingRelayUrl, kind);
        setItemsByKind((prev) => ({ ...prev, [kind]: items }));
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to load cloud library');
      } finally {
        setLoading(false);
      }
    },
    [itemsByKind, signalingRelayUrl]
  );

  useEffect(() => {
    if (!open) return;
    setCategoryFilter('All');
    void loadKind(activeKind);
  }, [open, activeKind, loadKind]);

  const currentItems = itemsByKind[activeKind] ?? [];

  const categories = useMemo(() => {
    const set = new Set<string>(['All']);
    for (const it of currentItems) {
      if (it.category) set.add(it.category);
    }
    return Array.from(set);
  }, [currentItems]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return currentItems.filter((it) => {
      if (categoryFilter !== 'All' && it.category !== categoryFilter) return false;
      if (!q) return true;
      return `${it.title} ${it.artist || ''} ${it.category || ''} ${it.abbreviation || ''} ${it.language || ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [currentItems, search, categoryFilter]);

  return {
    dialogRef,
    loading,
    error,
    search,
    setSearch,
    categoryFilter,
    setCategoryFilter,
    categories,
    filteredItems,
    notice,
    setNotice,
    loadKind
  };
}
