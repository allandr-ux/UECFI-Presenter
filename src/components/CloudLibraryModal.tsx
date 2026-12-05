import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Check,
  CloudDownload,
  FileText,
  Image as ImageIcon,
  Music,
  RefreshCw,
  Search,
  Sparkles,
  X
} from 'lucide-react';
import type { BibleVersion, ProgramItem } from '../../shared/types';
import { cn } from '../utils/cn';
import { restoreBundledMediaOnImport } from '../utils/mediaUpload';
import {
  downloadCloudFileBytes,
  downloadCloudFileJson,
  fetchCloudLibrary,
  resolveCloudMediaSrc,
  type CloudLibraryItem,
  type LibraryKind
} from '../utils/templateService';

interface CloudLibraryModalProps {
  open: boolean;
  signalingRelayUrl?: string;
  initialKind?: LibraryKind;
  onClose: () => void;
  onImportLibraryItems: (items: ProgramItem[]) => void;
  onBibleImported: (bible: BibleVersion) => Promise<void> | void;
  onMediaSaved?: (kind: 'songs' | 'images', title: string) => void;
}

const KIND_TABS: Array<{ id: LibraryKind; label: string; icon: React.ReactNode }> = [
  { id: 'bibles', label: 'Bibles', icon: <BookOpen size={14} /> },
  { id: 'lyrics', label: 'Song Lyrics', icon: <Sparkles size={14} /> },
  { id: 'docs', label: 'Docs', icon: <FileText size={14} /> },
  { id: 'songs', label: 'Songs (Audio)', icon: <Music size={14} /> },
  { id: 'images', label: 'Images', icon: <ImageIcon size={14} /> }
];

function formatBytes(bytes?: number): string {
  if (!bytes) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const CloudLibraryModal: React.FC<CloudLibraryModalProps> = ({
  open,
  signalingRelayUrl,
  initialKind = 'lyrics',
  onClose,
  onImportLibraryItems,
  onBibleImported,
  onMediaSaved
}) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [activeKind, setActiveKind] = useState<LibraryKind>(initialKind);
  const [itemsByKind, setItemsByKind] = useState<Partial<Record<LibraryKind, CloudLibraryItem[]>>>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [importedIds, setImportedIds] = useState<Record<string, boolean>>({});
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      setActiveKind(initialKind);
      setNotice(null);
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open, initialKind]);

  const loadKind = async (kind: LibraryKind, force = false) => {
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
  };

  useEffect(() => {
    if (!open) return;
    setCategoryFilter('All');
    void loadKind(activeKind);
  }, [open, activeKind, signalingRelayUrl]);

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

  const handleDownloadItem = async (item: CloudLibraryItem) => {
    if (!item.file?.url || downloadingId) return;
    setDownloadingId(item.id);
    setNotice(null);
    try {
      if (activeKind === 'bibles') {
        const bible = await downloadCloudFileJson<BibleVersion>(signalingRelayUrl, item.file.url);
        if (!bible || !Array.isArray(bible.books)) {
          throw new Error('Invalid Bible JSON file.');
        }
        const normalized: BibleVersion = {
          ...bible,
          id: bible.id || item.id,
          title: bible.title || item.title
        };
        await onBibleImported(normalized);
        setImportedIds((prev) => ({ ...prev, [item.id]: true }));
        setNotice({ ok: true, text: `Imported Bible "${normalized.title}".` });
      } else if (activeKind === 'lyrics' || activeKind === 'docs') {
        const raw = await downloadCloudFileJson<{
          items?: ProgramItem[];
          mediaAssets?: unknown;
        }>(signalingRelayUrl, item.file.url);
        const rawItems = Array.isArray(raw?.items)
          ? raw.items
          : raw && typeof raw === 'object' && 'blocks' in raw
            ? [raw as unknown as ProgramItem]
            : [];
        if (rawItems.length === 0) {
          throw new Error('No valid items found in exported file.');
        }
        let restored = await restoreBundledMediaOnImport(rawItems, raw?.mediaAssets);
        // Download attached audio file locally if present on the Song Lyrics record
        if (item.audioFile?.url && window.presenterAPI?.saveMediaFile) {
          const audioBytes = await downloadCloudFileBytes(signalingRelayUrl, item.audioFile.url);
          const savedAudio = await window.presenterAPI.saveMediaFile(item.audioFile.name, audioBytes);
          restored = restored.map((it) => ({ ...it, audioTrackUrl: savedAudio.url }));
        }
        onImportLibraryItems(restored);
        setImportedIds((prev) => ({ ...prev, [item.id]: true }));
        setNotice({
          ok: true,
          text: `Imported "${item.title}"${item.audioFile ? ' with audio' : ''} into your Library.`
        });
      } else if (activeKind === 'songs' || activeKind === 'images') {
        if (!window.presenterAPI?.saveMediaFile) {
          throw new Error('Local media storage is only available in the Electron desktop app.');
        }
        const bytes = await downloadCloudFileBytes(signalingRelayUrl, item.file.url);
        await window.presenterAPI.saveMediaFile(item.file.name, bytes);
        setImportedIds((prev) => ({ ...prev, [item.id]: true }));
        onMediaSaved?.(activeKind, item.title);
        setNotice({
          ok: true,
          text:
            activeKind === 'images'
              ? `Saved "${item.title}" to your local Uploads.`
              : `Saved audio "${item.title}" to your local Media library.`
        });
      }
    } catch (err) {
      setNotice({
        ok: false,
        text: err instanceof Error ? err.message : 'Download failed'
      });
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-label="Download Cloud Content"
      className="w-[min(94vw,860px)] max-w-[860px] rounded-2xl border border-subtle bg-panel p-0 text-text-primary shadow-2xl"
      onClose={() => {
        if (dialogRef.current) dialogRef.current.returnValue = '';
        onClose();
      }}
    >
      <div className="flex max-h-[84vh] flex-col">
        <div className="flex items-center justify-between border-b border-subtle px-5 py-3.5">
          <div className="flex items-center gap-2">
            <CloudDownload size={18} className="text-violet-600 dark:text-violet-400" />
            <h2 className="m-0 text-[1rem] font-bold">Cloud Library — Download Content</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="inline-flex cursor-pointer rounded-lg border border-subtle bg-transparent p-1.5 text-text-secondary hover:bg-hover hover:text-text-primary"
          >
            <X size={16} />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 border-b border-subtle bg-app/70 px-5 py-2.5">
          {KIND_TABS.map((tab) => {
            const active = activeKind === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveKind(tab.id)}
                className={cn(
                  'inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[0.78rem] font-semibold transition-colors',
                  active
                    ? 'border-violet-500 bg-violet-600 text-white'
                    : 'border-subtle bg-panel text-text-secondary hover:bg-hover hover:text-text-primary'
                )}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => void loadKind(activeKind, true)}
            disabled={loading}
            className="ml-auto inline-flex cursor-pointer items-center gap-1 rounded-lg border border-subtle bg-panel px-2.5 py-1.5 text-[0.76rem] text-text-secondary hover:bg-hover hover:text-text-primary disabled:opacity-50"
          >
            <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
            Refresh
          </button>
        </div>

        <div className="flex items-center gap-2.5 border-b border-subtle px-5 py-2.5">
          <div className="relative flex-1">
            <Search size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-text-muted" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={`Search ${activeKind}...`}
              className="w-full rounded-lg border border-subtle bg-panel-elevated py-1.5 pl-8 pr-3 text-[0.82rem] text-text-primary outline-none focus:border-violet-500"
            />
          </div>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-lg border border-subtle bg-panel-elevated px-2.5 py-1.5 text-[0.8rem] text-text-primary outline-none focus:border-violet-500"
          >
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat === 'All' ? 'All Categories' : cat}
              </option>
            ))}
          </select>
        </div>

        {notice && (
          <div
            className={cn(
              'mx-5 mt-3 rounded-lg border px-3 py-2 text-[0.8rem]',
              notice.ok
                ? 'border-emerald-500/40 bg-emerald-500/12 text-emerald-700 dark:bg-emerald-950/35 dark:text-emerald-200'
                : 'border-rose-500/40 bg-rose-500/12 text-rose-700 dark:bg-rose-950/35 dark:text-rose-200'
            )}
          >
            {notice.text}
          </div>
        )}

        <div className="min-h-[280px] flex-1 overflow-y-auto p-5">
          {error && (
            <div className="rounded-lg border border-rose-500/40 bg-rose-500/12 p-3 text-[0.82rem] text-rose-700 dark:bg-rose-950/30 dark:text-rose-200">
              {error}
            </div>
          )}
          {loading ? (
            <div className="py-12 text-center text-[0.84rem] text-text-secondary">
              Loading {activeKind}...
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="rounded-xl border border-dashed border-subtle py-12 text-center text-[0.84rem] text-text-secondary">
              No downloadable {activeKind} available yet.
            </div>
          ) : activeKind === 'images' ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {filteredItems.map((item) => {
                const imgUrl = resolveCloudMediaSrc(signalingRelayUrl, item.file?.url);
                const busy = downloadingId === item.id;
                const done = Boolean(importedIds[item.id]);
                return (
                  <div
                    key={item.id}
                    className="flex flex-col overflow-hidden rounded-xl border border-subtle bg-panel-elevated"
                  >
                    <div className="relative aspect-video bg-app">
                      {imgUrl && (
                        <img src={imgUrl} alt={item.title} className="h-full w-full object-cover" />
                      )}
                      {item.category && (
                        <span className="absolute right-1.5 top-1.5 rounded bg-black/70 px-1.5 py-0.5 text-[0.65rem] font-semibold text-slate-200">
                          {item.category}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-1 flex-col gap-2 p-2.5">
                      <div className="truncate text-[0.82rem] font-semibold">{item.title}</div>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleDownloadItem(item)}
                        className="mt-auto inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border-0 bg-violet-600 px-2.5 py-1.5 text-[0.76rem] font-semibold text-white hover:bg-violet-500 disabled:opacity-50"
                      >
                        {done ? <Check size={13} /> : <CloudDownload size={13} />}
                        {busy ? 'Saving...' : done ? 'Saved to Uploads' : 'Save to Uploads'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="flex flex-col gap-2.5">
              {filteredItems.map((item) => {
                const busy = downloadingId === item.id;
                const done = Boolean(importedIds[item.id]);
                const audioSrc =
                  activeKind === 'songs'
                    ? resolveCloudMediaSrc(signalingRelayUrl, item.file?.url)
                    : resolveCloudMediaSrc(signalingRelayUrl, item.audioFile?.url);
                return (
                  <div
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-subtle bg-panel-elevated px-4 py-3"
                  >
                    <div className="min-w-[200px] flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[0.9rem] font-bold text-text-primary">{item.title}</span>
                        {item.category && (
                          <span className="rounded-full border border-subtle bg-panel px-2 py-0.5 text-[0.68rem] text-text-secondary">
                            {item.category}
                          </span>
                        )}
                        {item.abbreviation && (
                          <span className="rounded-full border border-violet-500/40 bg-violet-500/12 px-2 py-0.5 text-[0.68rem] font-semibold text-violet-700 dark:bg-violet-950/40 dark:text-violet-200">
                            {item.abbreviation}
                          </span>
                        )}
                        {item.audioFile && (
                          <span className="rounded-full border border-emerald-500/40 bg-emerald-500/12 px-2 py-0.5 text-[0.68rem] text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-200">
                            + Audio
                          </span>
                        )}
                      </div>
                      <div className="mt-1 text-[0.76rem] text-text-secondary">
                        {item.artist ? `by ${item.artist} • ` : ''}
                        {item.language ? `${item.language} • ` : ''}
                        {typeof item.blockCount === 'number' ? `${item.blockCount} blocks • ` : ''}
                        {formatBytes(item.file?.size)}
                      </div>
                      {item.description && (
                        <div className="mt-0.5 text-[0.75rem] text-text-muted">{item.description}</div>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {audioSrc && (
                        <audio controls preload="none" src={audioSrc} className="h-8 max-w-[220px]" />
                      )}
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleDownloadItem(item)}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border-0 bg-violet-600 px-3 py-1.5 text-[0.78rem] font-semibold text-white hover:bg-violet-500 disabled:opacity-50"
                      >
                        {done ? <Check size={14} /> : <CloudDownload size={14} />}
                        {busy
                          ? 'Downloading...'
                          : done
                            ? 'Imported'
                            : activeKind === 'songs'
                              ? 'Save Audio'
                              : 'Download & Import'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </dialog>
  );
};
