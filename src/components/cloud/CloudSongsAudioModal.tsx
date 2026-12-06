import React, { useState } from 'react';
import { CloudDownload, Music, RefreshCw, Search, X } from 'lucide-react';
import { cn } from '../../utils/cn';
import {
  downloadCloudFileBytes,
  resolveCloudMediaSrc,
  type CloudLibraryItem
} from '../../utils/templateService';
import { formatCloudBytes, useCloudCatalog } from './useCloudCatalog';

interface CloudSongsAudioModalProps {
  open: boolean;
  signalingRelayUrl?: string;
  onClose: () => void;
  /** Called after the chosen audio file is downloaded and saved locally. */
  onSelectAudio: (audioUrl: string, audioFileName: string) => void;
}

/**
 * Dedicated modal for selecting and downloading Songs (Audio) from the Cloud Library.
 * Opened from the "Cloud" button in the Edit Song screen's Audio Track & Sync section.
 */
export const CloudSongsAudioModal: React.FC<CloudSongsAudioModalProps> = ({
  open,
  signalingRelayUrl,
  onClose,
  onSelectAudio
}) => {
  const {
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
  } = useCloudCatalog(open, 'songs', signalingRelayUrl);

  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const handleSelectSong = async (item: CloudLibraryItem) => {
    if (!item.file?.url || downloadingId) return;
    setDownloadingId(item.id);
    setNotice(null);
    try {
      if (!window.presenterAPI?.saveMediaFile) {
        throw new Error('Local media storage is only available in the Electron desktop app.');
      }
      const bytes = await downloadCloudFileBytes(signalingRelayUrl, item.file.url);
      const saved = await window.presenterAPI.saveMediaFile(item.file.name, bytes);
      onSelectAudio(saved.url, item.title || item.file.name);
      onClose();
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
      aria-label="Cloud Songs Audio"
      className="w-[min(94vw,820px)] max-w-[820px] rounded-2xl border border-subtle bg-panel p-0 text-text-primary shadow-2xl"
      onClose={() => {
        if (dialogRef.current) dialogRef.current.returnValue = '';
        onClose();
      }}
    >
      <div className="flex max-h-[84vh] flex-col">
        <div className="flex items-center justify-between border-b border-subtle px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Music size={18} className="text-violet-600 dark:text-violet-400" />
            <h2 className="m-0 text-[1rem] font-bold">Cloud Songs (Audio)</h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void loadKind('songs', true)}
              disabled={loading}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-subtle bg-panel-elevated px-2.5 py-1.5 text-[0.76rem] text-text-secondary hover:bg-hover hover:text-text-primary disabled:opacity-50"
            >
              <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
              Refresh
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="inline-flex cursor-pointer rounded-lg border border-subtle bg-transparent p-1.5 text-text-secondary hover:bg-hover hover:text-text-primary"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2.5 border-b border-subtle px-5 py-2.5">
          <div className="relative flex-1">
            <Search size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-text-muted" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search cloud songs..."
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
              Loading songs...
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="rounded-xl border border-dashed border-subtle py-12 text-center text-[0.84rem] text-text-secondary">
              No downloadable songs available yet.
            </div>
          ) : (
            <div className="flex flex-col gap-2.5">
              {filteredItems.map((item) => {
                const busy = downloadingId === item.id;
                const audioSrc = resolveCloudMediaSrc(signalingRelayUrl, item.file?.url);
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
                      </div>
                      <div className="mt-1 text-[0.76rem] text-text-secondary">
                        {item.artist ? `by ${item.artist} • ` : ''}
                        {item.language ? `${item.language} • ` : ''}
                        {formatCloudBytes(item.file?.size)}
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
                        disabled={downloadingId !== null}
                        onClick={() => void handleSelectSong(item)}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border-0 bg-violet-600 px-3 py-1.5 text-[0.78rem] font-semibold text-white hover:bg-violet-500 disabled:opacity-50"
                      >
                        <CloudDownload size={14} />
                        {busy ? 'Downloading...' : 'Use Audio'}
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
