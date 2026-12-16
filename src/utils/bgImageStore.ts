import { useEffect, useState } from 'react';
import type { ProgramItem } from '../../shared/types';

export interface SavedBgImage {
  id: string;
  name: string;
  dataUrl: string;
  cssValue: string;
  createdAt: number;
}

const DB_NAME = 'uecfi_presenter_bg_db';
const STORE_NAME = 'images';
const DB_VERSION = 1;

const listeners = new Set<(images: SavedBgImage[]) => void>();
let cachedImages: SavedBgImage[] | null = null;

function openBgDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function notifyListeners(images: SavedBgImage[]) {
  cachedImages = images;
  for (const cb of listeners) {
    cb(images);
  }
}

export async function loadSavedBgImages(): Promise<SavedBgImage[]> {
  try {
    const db = await openBgDb();
    const all = await new Promise<SavedBgImage[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => resolve((req.result as SavedBgImage[]) ?? []);
      req.onerror = () => reject(req.error);
    });
    const sorted = [...all].sort((a, b) => b.createdAt - a.createdAt);
    cachedImages = sorted;
    return sorted;
  } catch {
    return cachedImages ?? [];
  }
}

/**
 * Saves an uploaded background image to IndexedDB (deduplicating by dataUrl)
 * and notifies all active pickers across the app.
 */
export async function saveBgImage(name: string, dataUrl: string): Promise<SavedBgImage> {
  const existing = (cachedImages ?? (await loadSavedBgImages())).find(
    (img) => img.dataUrl === dataUrl
  );
  if (existing) return existing;

  const entry: SavedBgImage = {
    id: `bg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name,
    dataUrl,
    cssValue: `url("${dataUrl}") center/cover no-repeat`,
    createdAt: Date.now()
  };

  try {
    const db = await openBgDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(entry);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch {
    // Ignore storage errors gracefully and still update in-memory cache
  }

  const next = [entry, ...(cachedImages ?? [])];
  notifyListeners(next);
  return entry;
}

function extractBackgroundImageUrls(css: string | undefined): string[] {
  if (!css || !css.includes('url(')) return [];
  const urls: string[] = [];
  const pattern = /url\(\s*(?:"([^"]+)"|'([^']+)'|([^)]+?))\s*\)/g;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(css)) !== null) {
    const url = (match[1] ?? match[2] ?? match[3] ?? '').trim();
    // Blob URLs die with the session, so they cannot be saved for later picking.
    if (url && !url.startsWith('blob:')) {
      urls.push(url);
    }
  }
  return urls;
}

function deriveSavedBgName(url: string, fallbackName: string): string {
  if (!url.startsWith('data:')) {
    const pathPart = url.split(/[?#]/)[0];
    const rawName = pathPart.substring(pathPart.lastIndexOf('/') + 1);
    let fileName = rawName;
    try {
      fileName = decodeURIComponent(rawName);
    } catch {
      // Keep the raw file name when decoding fails
    }
    if (fileName && /\.[a-z0-9]{2,5}$/i.test(fileName)) {
      return fileName;
    }
  }
  const title = fallbackName.trim();
  return title ? `${title} background` : 'Imported background';
}

/**
 * Saves any background images referenced by the given CSS values (e.g. an imported
 * slide template's gradient/color) into the saved background images library.
 */
export async function saveBackgroundImagesFromCssValues(
  cssValues: Array<string | undefined>,
  fallbackName: string
): Promise<void> {
  const seen = new Set<string>();
  for (const css of cssValues) {
    for (const url of extractBackgroundImageUrls(css)) {
      if (seen.has(url)) continue;
      seen.add(url);
      try {
        await saveBgImage(deriveSavedBgName(url, fallbackName), url);
      } catch {
        // Ignore storage errors for a single background image
      }
    }
  }
}

/**
 * Saves background images carried by imported items (item background, stacked verse
 * background, and per-block backgrounds) into the saved background images library
 * so they can be picked again from the background picker. Already-saved images
 * are deduplicated by `saveBgImage`.
 */
export async function saveBackgroundImagesFromItems(items: ProgramItem[]): Promise<void> {
  for (const item of items) {
    await saveBackgroundImagesFromCssValues(
      [
        item.themeBackground,
        item.verseStackedThemeBackground,
        ...(item.blocks ?? []).map((block) => block.background)
      ],
      item.title
    );
  }
}

export async function deleteSavedBgImage(id: string): Promise<void> {
  try {
    const db = await openBgDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.delete(id);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch {
    // Ignore storage errors gracefully
  }

  const next = (cachedImages ?? []).filter((img) => img.id !== id);
  notifyListeners(next);
}

/**
 * React hook for accessing and mutating the shared saved background image library.
 */
export function useSavedBgImages() {
  const [images, setImages] = useState<SavedBgImage[]>(cachedImages ?? []);

  useEffect(() => {
    listeners.add(setImages);
    if (cachedImages === null) {
      loadSavedBgImages().then((loaded) => setImages(loaded));
    } else {
      setImages(cachedImages);
    }
    return () => {
      listeners.delete(setImages);
    };
  }, []);

  return {
    images,
    saveImage: saveBgImage,
    deleteImage: deleteSavedBgImage
  };
}
