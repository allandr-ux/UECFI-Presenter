import React, { useState } from 'react';
import { Check, CloudDownload, Image as ImageIcon, RefreshCw, Search, X } from 'lucide-react';
import { cn } from '../../utils/cn';
import { saveBgImage } from '../../utils/bgImageStore';
import {
  downloadCloudFileBytes,
  resolveCloudMediaSrc,
  type CloudLibraryItem
} from '../../utils/templateService';
import { useCloudCatalog } from './useCloudCatalog';

interface CloudImagesModalProps {
  open: boolean;
  signalingRelayUrl?: string;
  onClose: () => void;
  /** Called when the user clicks "Set as BG" with the saved image's CSS background value. */
  onSetBackground: (cssValue: string) => void;
  onImageSaved?: (title: string) => void;
}

/**
 * Dedicated modal for browsing Cloud background images from Quick Settings.
 * Offers "Save to Uploads" and "Set as BG" on each image; both actions persist
 * the downloaded image into local media storage and Saved background images.
 */
export const CloudImagesModal: React.FC<CloudImagesModalProps> = ({
  open,
  signalingRelayUrl,
  onClose,
  onSetBackground,
  onImageSaved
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
  } = useCloudCatalog(open, 'images', signalingRelayUrl);

  const [busyState, setBusyState] = useState<{ id: string; mode: 'save' | 'bg' } | null>(null);
  const [savedIds, setSavedIds] = useState<Record<string, boolean>>({});

  const persistCloudImage = async (item: CloudLibraryItem): Promise<string> => {
    if (!item.file?.url) {
      throw new Error('Image file URL is missing.');
    }
    if (!window.presenterAPI?.saveMediaFile) {
      throw new Error('Local media storage is only available in the Electron desktop app.');
    }
    const bytes = await downloadCloudFileBytes(signalingRelayUrl, item.file.url);
    const savedMedia = await window.presenterAPI.saveMediaFile(item.file.name, bytes);
    // Persist in Saved background images (IndexedDB) so it immediately appears in BackgroundImagePicker.
    const savedBg = await saveBgImage(item.title || item.file.name, savedMedia.url);
    return savedBg.cssValue;
  };

  const handleAction = async (item: CloudLibraryItem, mode: 'save' | 'bg') => {
    if (!item.file?.url || busyState) return;
    setBusyState({ id: item.id, mode });
    setNotice(null);
    try {
      const cssValue = await persistCloudImage(item);
      setSavedIds((prev) => ({ ...prev, [item.id]: true }));
      onImageSaved?.(item.title);
      if (mode === 'bg') {
        onSetBackground(cssValue);
        onClose();
      } else {
        setNotice({ ok: true, text: `Saved "${item.title}" to Saved Images.` });
      }
    } catch (err) {
      setNotice({
        ok: false,
        text: err instanceof Error ? err.message : 'Download failed'
      });
    } finally {
      setBusyState(null);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-label="Cloud Images"
      className="w-[min(94vw,860px)] max-w-[860px] rounded-2xl border border-subtle bg-panel p-0 text-text-primary shadow-2xl"
      onClose={() => {
        if (dialogRef.current) dialogRef.current.returnValue = '';
        onClose();
      }}
    >
      <div className="flex max-h-[84vh] flex-col">
        <div className="flex items-center justify-between border-b border-subtle px-5 py-3.5">
          <div className="flex items-center gap-2">
            <ImageIcon size={18} className="text-violet-600 dark:text-violet-400" />
            <h2 className="m-0 text-[1rem] font-bold">Cloud Background Images</h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void loadKind('images', true)}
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
              placeholder="Search cloud images..."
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
              Loading images...
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="rounded-xl border border-dashed border-subtle py-12 text-center text-[0.84rem] text-text-secondary">
              No downloadable images available yet.
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {filteredItems.map((item) => {
                const imgUrl = resolveCloudMediaSrc(signalingRelayUrl, item.file?.url);
                const isSaving = busyState?.id === item.id && busyState.mode === 'save';
                const isSettingBg = busyState?.id === item.id && busyState.mode === 'bg';
                const anyBusy = busyState !== null;
                const done = Boolean(savedIds[item.id]);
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
                      <div className="truncate text-[0.82rem] font-semibold" title={item.title}>
                        {item.title}
                      </div>
                      <div className="mt-auto grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          disabled={anyBusy}
                          onClick={() => void handleAction(item, 'save')}
                          className="inline-flex cursor-pointer items-center justify-center gap-1 rounded-lg border border-subtle bg-panel px-2 py-1.5 text-[0.72rem] font-semibold text-text-primary transition-colors hover:bg-hover disabled:opacity-50"
                        >
                          {done ? <Check size={12} /> : <CloudDownload size={12} />}
                          {isSaving ? 'Downloading...' : done ? 'Downloaded' : 'Download'}
                        </button>
                        <button
                          type="button"
                          disabled={anyBusy}
                          onClick={() => void handleAction(item, 'bg')}
                          className="inline-flex cursor-pointer items-center justify-center gap-1 rounded-lg border-0 bg-violet-600 px-2 py-1.5 text-[0.72rem] font-semibold text-white transition-colors hover:bg-violet-500 disabled:opacity-50"
                        >
                          <ImageIcon size={12} />
                          {isSettingBg ? 'Applying...' : 'Set as BG'}
                        </button>
                      </div>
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
