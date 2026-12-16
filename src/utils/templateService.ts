import type { CanvasElement } from '../../shared/types';

export type TemplateCategory =
  | 'General'
  | 'Worship'
  | 'Tema'
  | 'Logo'
  | 'Announcement'
  | 'Youth'
  | 'Event';

export interface CommunityTemplateSlide {
  backgroundColor?: string;
  backgroundGradient?: string;
  canvasElements: CanvasElement[];
}

export interface CommunityTemplate {
  id: string;
  title: string;
  category: TemplateCategory;
  author: string;
  status?: 'pending' | 'approved' | 'rejected';
  thumbnailUrl?: string;
  thumbnailDataUrl?: string;
  mediaAssets?: Record<string, string>;
  createdAt: string;
  approvedAt?: string;
  slide: CommunityTemplateSlide;
}

export interface SubmitTemplatePayload {
  id?: string;
  title: string;
  category: TemplateCategory;
  author: string;
  thumbnailUrl?: string;
  thumbnailDataUrl?: string;
  mediaAssets?: Record<string, string>;
  slide: CommunityTemplateSlide;
}

export function createTemplateId(): string {
  return `tpl-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

const DEFAULT_RELAY_URL = 'wss://remote.uecfi.net/ws';
const DEFAULT_HTTP_BASE = 'https://remote.uecfi.net';
let lastWorkingHttpBase: string | null = null;

/**
 * Converts a WebSocket signaling relay URL (e.g. wss://remote.uecfi.net/ws)
 * into its HTTP(S) origin base URL (e.g. https://remote.uecfi.net).
 */
export function relayUrlToHttpBase(relayUrl?: string): string {
  const raw = (relayUrl || '').trim() || DEFAULT_RELAY_URL;
  try {
    const normalized = raw
      .replace(/^wss:\/\//i, 'https://')
      .replace(/^ws:\/\//i, 'http://');
    const parsed = new URL(
      /^https?:\/\//i.test(normalized) ? normalized : `https://${normalized}`,
    );
    return `${parsed.protocol}//${parsed.host}`;
  } catch {
    return 'https://remote.uecfi.net';
  }
}

/**
 * Sends a lightweight health ping to keep the Render signaling server awake
 * while desktop apps are online. Fails silently so it never disrupts the UI.
 */
export async function pingSignalingHealth(relayUrl?: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return false;
  }
  const base = relayUrlToHttpBase(relayUrl);
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const res = await fetch(`${base}/health`, {
      method: 'GET',
      cache: 'no-store',
      signal: controller.signal,
    });
    clearTimeout(timer);
    return res.ok;
  } catch {
    return false;
  }
}

/**
 * Executes a cloud API request against the configured/last-working base URL and
 * automatically falls back to `DEFAULT_HTTP_BASE` if a custom URL fails or returns !ok.
 */
async function fetchWithCloudFallback(
  relayUrl: string | undefined,
  apiPath: string,
  init?: RequestInit,
  timeoutMs = 25_000,
): Promise<Response> {
  const base = lastWorkingHttpBase || relayUrlToHttpBase(relayUrl);
  let usedBase = base;
  let res: Response;
  try {
    res = await fetchWithTimeout(`${base}${apiPath}`, init, timeoutMs);
    if (!res.ok && base !== DEFAULT_HTTP_BASE) {
      usedBase = DEFAULT_HTTP_BASE;
      res = await fetchWithTimeout(`${DEFAULT_HTTP_BASE}${apiPath}`, init, timeoutMs);
    }
  } catch (err) {
    if (base === DEFAULT_HTTP_BASE) throw err;
    usedBase = DEFAULT_HTTP_BASE;
    res = await fetchWithTimeout(`${DEFAULT_HTTP_BASE}${apiPath}`, init, timeoutMs);
  }
  if (res.ok) {
    lastWorkingHttpBase = usedBase;
  }
  return res;
}

/**
 * Fetches approved community templates from the signaling server.
 */
export async function fetchApprovedTemplates(
  relayUrl?: string,
): Promise<{ templates: CommunityTemplate[]; storageMode?: string }> {
  const res = await fetchWithCloudFallback(relayUrl, '/api/templates', {
    method: 'GET',
    cache: 'no-store',
  });
  if (!res.ok) {
    throw new Error(`Failed to fetch templates (${res.status})`);
  }
  const data = await res.json();
  return {
    templates: Array.isArray(data?.templates) ? data.templates : [],
    storageMode: data?.storageMode,
  };
}

/**
 * Resolves a server-relative asset path (e.g. /api/templates/assets/...)
 * against the signaling server's HTTP base URL.
 */
export function resolveTemplateAssetUrl(
  relayUrl: string | undefined,
  assetPath: string | undefined,
): string | undefined {
  if (!assetPath) return undefined;
  if (/^(https?:|uecfi-media:)/i.test(assetPath)) return assetPath;
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,/i.test(assetPath)) return assetPath;
  if (/^data:/i.test(assetPath)) return undefined;
  const base = lastWorkingHttpBase || relayUrlToHttpBase(relayUrl);
  return `${base}${assetPath.startsWith('/') ? assetPath : `/${assetPath}`}`;
}

/**
 * Resolves a cloud image/audio URL for <img> and <audio> tags, routing through
 * the Electron `uecfi-cloud://` main-process proxy when available so packaged
 * file:// renderers load thumbnails and previews reliably.
 */
export function resolveCloudMediaSrc(
  relayUrl: string | undefined,
  assetPath: string | undefined,
): string | undefined {
  const resolved = resolveTemplateAssetUrl(relayUrl, assetPath);
  if (!resolved) return undefined;
  if (
    /^https?:\/\//i.test(resolved) &&
    typeof window !== 'undefined' &&
    Boolean(window.presenterAPI?.fetchCloudUrl)
  ) {
    return `uecfi-cloud://proxy/?url=${encodeURIComponent(resolved)}`;
  }
  return resolved;
}

async function fetchWithTimeout(input: string, init?: RequestInit, timeoutMs = 25_000): Promise<Response> {
  // Route HTTP(S) cloud requests through Electron main process when available so
  // packaged file:// renderers bypass Origin/CORS restrictions.
  if (/^https?:\/\//i.test(input) && typeof window !== 'undefined' && window.presenterAPI?.fetchCloudUrl) {
    let bodyPayload: Uint8Array | string | undefined;
    if (typeof init?.body === 'string') {
      bodyPayload = init.body;
    } else if (init?.body instanceof Uint8Array) {
      bodyPayload = init.body;
    } else if (init?.body instanceof Blob) {
      bodyPayload = new Uint8Array(await init.body.arrayBuffer());
    }
    const headersRecord: Record<string, string> = {};
    if (init?.headers) {
      new Headers(init.headers).forEach((value, key) => {
        headersRecord[key] = value;
      });
    }
    const ipcRes = await window.presenterAPI.fetchCloudUrl({
      url: input,
      method: init?.method,
      headers: Object.keys(headersRecord).length > 0 ? headersRecord : undefined,
      body: bodyPayload,
      timeoutMs,
    });
    return new Response(ipcRes.data.slice(), {
      status: ipcRes.status,
      statusText: ipcRes.statusText,
    });
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(input, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

function replaceAssetUrls<T>(value: T, replacements: Map<string, string>): T {
  if (typeof value === 'string') {
    const exact = replacements.get(value);
    if (exact !== undefined) return exact as unknown as T;
    let next: string = value;
    // Sort longest-first so a shorter URL can never partially match a longer one
    const entries = Array.from(replacements.entries()).sort((a, b) => b[0].length - a[0].length);
    for (const [from, to] of entries) {
      if (next.includes(from)) {
        next = next.split(from).join(to);
      }
    }
    return next as unknown as T;
  }
  if (Array.isArray(value)) {
    return value.map((item) => replaceAssetUrls(item, replacements)) as unknown as T;
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      out[k] = replaceAssetUrls(v, replacements);
    }
    return out as T;
  }
  return value;
}

/**
 * Uploads a single binary file (image, background, 3D .glb, or JPEG thumbnail)
 * to the signaling server / R2 and returns its server-relative URL.
 */
export async function uploadTemplateAsset(
  relayUrl: string | undefined,
  fileName: string,
  bytes: Uint8Array | ArrayBuffer | Blob,
  contentType = 'application/octet-stream',
  templateId?: string,
): Promise<string> {
  const body = bytes instanceof Uint8Array ? new Blob([bytes.slice()], { type: contentType }) : bytes;
  const qs = new URLSearchParams({ name: fileName });
  if (templateId) qs.set('templateId', templateId);
  const res = await fetchWithCloudFallback(
    relayUrl,
    `/api/templates/assets?${qs.toString()}`,
    {
      method: 'POST',
      headers: {
        'Content-Type': contentType,
        'X-File-Name': fileName,
        ...(templateId ? { 'X-Template-Id': templateId } : {}),
      },
      body,
    },
    30_000,
  );
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.url) {
    throw new Error(data?.error || `Asset upload failed (${res.status})`);
  }
  return data.url as string;
}

export function dataUrlToBlob(dataUrl: string): Blob {
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx === -1) {
    throw new Error('Invalid data URL');
  }
  const header = dataUrl.slice(0, commaIdx);
  const b64 = dataUrl.slice(commaIdx + 1);
  const mimeMatch = header.match(/^data:([^;]+)/i);
  const mime = mimeMatch ? mimeMatch[1] : 'application/octet-stream';
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

/**
 * Uploads all local/inline assets (`uecfi-media://local/...`, `http://127.0.0.1:...`,
 * `blob:...`, and non-SVG `data:image/...`) referenced by a slide as real binary files
 * and rewrites their URLs to `/api/templates/assets/...`.
 */
export async function uploadSlideAssetsAndRewrite(
  relayUrl: string | undefined,
  slide: CommunityTemplateSlide,
  templateId?: string,
): Promise<CommunityTemplateSlide> {
  let serialized = JSON.stringify(slide);
  const urlSet = new Set<string>();

  for (const m of serialized.matchAll(/uecfi-media:\/\/local\/[a-zA-Z0-9._-]+/g)) {
    if (m[0]) urlSet.add(m[0]);
  }
  for (const m of serialized.matchAll(/http:\/\/(?:127\.0\.0\.1|localhost):\d+\/[^"'\s)\\]+/g)) {
    if (m[0]) urlSet.add(m[0]);
  }
  for (const m of serialized.matchAll(/blob:[^"'\s)\\]+/g)) {
    if (m[0]) urlSet.add(m[0]);
  }
  for (const m of serialized.matchAll(/data:image\/(?:png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+/g)) {
    if (m[0]) urlSet.add(m[0]);
  }

  if (urlSet.size === 0) return slide;

  const replacements = new Map<string, string>();
  let idx = 0;
  for (const srcUrl of urlSet) {
    idx += 1;
    let blob: Blob;
    if (srcUrl.startsWith('data:')) {
      blob = dataUrlToBlob(srcUrl);
    } else {
      const res = await fetchWithTimeout(srcUrl, undefined, 20_000);
      if (!res.ok) {
        throw new Error(`Could not read local asset for upload (${res.status}).`);
      }
      blob = await res.blob();
    }
    let fileName = `asset-${idx}.bin`;
    if (srcUrl.startsWith('uecfi-media://') || srcUrl.startsWith('http://')) {
      const lastSeg = srcUrl.split('/').pop()?.split('?')[0];
      if (lastSeg) fileName = lastSeg;
    } else if (blob.type.includes('/')) {
      const ext = blob.type.split('/')[1].replace(/[^a-z0-9]/gi, '') || 'bin';
      fileName = `image-${idx}.${ext === 'jpeg' ? 'jpg' : ext}`;
    }
    const assetUrl = await uploadTemplateAsset(
      relayUrl,
      fileName,
      blob,
      blob.type || 'application/octet-stream',
      templateId,
    );
    replacements.set(srcUrl, assetUrl);
  }
  return replacements.size > 0 ? replaceAssetUrls(slide, replacements) : slide;
}

/**
 * Downloads any `/api/templates/assets/<assetId>/<fileName>` binary files
 * referenced by a template slide into the local Electron media directory and
 * remaps their URLs to `uecfi-media://local/...`.
 */
export async function downloadTemplateAssetsAndRewrite(
  relayUrl: string | undefined,
  slide: CommunityTemplateSlide,
): Promise<CommunityTemplateSlide> {
  if (!window.presenterAPI?.saveMediaFile) return slide;
  const serialized = JSON.stringify(slide);
  const matches = serialized.matchAll(
    /(?:https?:\/\/[^"'\s)\\]+)?\/api\/templates\/assets\/([a-zA-Z0-9_-]+)\/([a-zA-Z0-9._-]+)/g
  );
  const paths = new Map<string, string>();
  for (const m of matches) {
    if (m[0] && m[2] && m[2] !== '.' && m[2] !== '..') paths.set(m[0], m[2]);
  }
  if (paths.size === 0) return slide;

  const base = lastWorkingHttpBase || relayUrlToHttpBase(relayUrl);
  const replacements = new Map<string, string>();
  for (const [assetPath, fileName] of paths.entries()) {
    try {
      const fetchUrl = /^https?:\/\//i.test(assetPath) ? assetPath : `${base}${assetPath}`;
      const res = await fetchWithTimeout(fetchUrl, undefined, 20_000);
      if (!res.ok) continue;
      const bytes = new Uint8Array(await res.arrayBuffer());
      const saved = await window.presenterAPI.saveMediaFile(fileName, bytes);
      replacements.set(assetPath, saved.url);
    } catch {
      // Skip unreachable asset
    }
  }
  return replacements.size > 0 ? replaceAssetUrls(slide, replacements) : slide;
}

/**
 * Submits the current slide as a community template for admin moderation.
 */
export async function submitCommunityTemplate(
  relayUrl: string | undefined,
  payload: SubmitTemplatePayload,
): Promise<{ ok: boolean; id: string; status: string }> {
  const res = await fetchWithCloudFallback(relayUrl, '/api/templates', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || `Submission failed (${res.status})`);
  }
  return data;
}

/**
 * Renders a lightweight 320x180 JPEG preview of a slide's background, shapes,
 * and text elements for display in the template browser and admin queue.
 */
export function generateSlideThumbnailDataUrl(
  slide: CommunityTemplateSlide,
): string | undefined {
  if (typeof document === 'undefined') return undefined;
  try {
    const width = 320;
    const height = 180;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    // Draw background color or gradient approximation
    ctx.fillStyle = slide.backgroundColor || '#1e293b';
    ctx.fillRect(0, 0, width, height);

    if (slide.backgroundGradient) {
      const hexMatches = slide.backgroundGradient.match(/#[0-9a-fA-F]{3,8}|rgba?\([^)]+\)/g);
      if (hexMatches && hexMatches.length >= 2) {
        const grad = ctx.createLinearGradient(0, 0, width, height);
        grad.addColorStop(0, hexMatches[0]);
        grad.addColorStop(1, hexMatches[hexMatches.length - 1]);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, width, height);
      }
    }

    const elements = Array.isArray(slide.canvasElements) ? slide.canvasElements : [];
    const sorted = [...elements].sort((a, b) => (a.zIndex ?? 0) - (b.zIndex ?? 0));

    for (const el of sorted) {
      const x = ((el.x ?? 0) / 100) * width;
      const y = ((el.y ?? 0) / 100) * height;
      const w = ((el.width ?? 20) / 100) * width;
      const h = ((el.height ?? 10) / 100) * height;

      ctx.save();
      ctx.globalAlpha = el.opacity ?? 1;

      if (el.kind === 'shape') {
        ctx.fillStyle = el.backgroundColor || 'rgba(255,255,255,0.2)';
        if (el.shapeType === 'circle') {
          ctx.beginPath();
          ctx.ellipse(x + w / 2, y + h / 2, Math.max(1, w / 2), Math.max(1, h / 2), 0, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillRect(x, y, w, h);
        }
      } else if (el.kind === 'text') {
        if (el.backgroundColor && el.backgroundColor !== 'transparent') {
          ctx.fillStyle = el.backgroundColor;
          ctx.fillRect(x, y, w, h);
        }
        const rawText = (el.text || '').replace(/<[^>]+>/g, '').trim();
        if (rawText) {
          const scaledFontSize = Math.max(6, Math.min(28, ((el.fontSize || 32) / 1080) * height * 1.6));
          ctx.font = `${el.fontWeight || '600'} ${scaledFontSize}px ${el.fontFamily || 'sans-serif'}`;
          ctx.fillStyle = el.color || '#ffffff';
          ctx.textBaseline = 'top';
          const align = el.textAlign || 'left';
          ctx.textAlign = align;
          const textX = align === 'center' ? x + w / 2 : align === 'right' ? x + w : x + 2;
          const lines = rawText.split('\n').slice(0, 3);
          lines.forEach((line, idx) => {
            ctx.fillText(line.slice(0, 42), textX, y + 2 + idx * (scaledFontSize * 1.15), Math.max(10, w - 4));
          });
        }
      } else if (el.kind === 'image' || el.kind === 'frame' || el.kind === 'video') {
        ctx.fillStyle = el.kind === 'video' ? 'rgba(15, 23, 42, 0.78)' : 'rgba(148, 163, 184, 0.25)';
        ctx.fillRect(x, y, w, h);
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.5)';
        ctx.strokeRect(x, y, w, h);
        if (el.kind === 'video') {
          const cx = x + w / 2;
          const cy = y + h / 2;
          const r = Math.max(4, Math.min(w, h) * 0.16);
          ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
          ctx.beginPath();
          ctx.moveTo(cx - r * 0.4, cy - r * 0.65);
          ctx.lineTo(cx + r * 0.75, cy);
          ctx.lineTo(cx - r * 0.4, cy + r * 0.65);
          ctx.closePath();
          ctx.fill();
        }
      }

      ctx.restore();
    }

    return canvas.toDataURL('image/jpeg', 0.72);
  } catch {
    return undefined;
  }
}

export type LibraryKind = 'bibles' | 'lyrics' | 'docs' | 'songs' | 'images';

export interface CloudLibraryFileRef {
  name: string;
  url: string;
  size?: number;
  contentType?: string;
}

export interface CloudLibraryItem {
  id: string;
  kind: LibraryKind;
  title: string;
  category?: string;
  subtitle?: string;
  artist?: string;
  language?: string;
  abbreviation?: string;
  description?: string;
  blockCount?: number;
  file?: CloudLibraryFileRef;
  audioFile?: CloudLibraryFileRef;
  createdAt?: string;
  updatedAt?: string;
}

/**
 * Fetches downloadable library items (bibles, lyrics, docs, songs, images)
 * from the signaling server / R2.
 */
export async function fetchCloudLibrary(
  relayUrl: string | undefined,
  kind: LibraryKind,
): Promise<CloudLibraryItem[]> {
  const res = await fetchWithCloudFallback(relayUrl, `/api/library/${kind}`, {
    method: 'GET',
    cache: 'no-store',
  });
  if (!res.ok) {
    throw new Error(`Failed to load ${kind} (${res.status})`);
  }
  const data = await res.json();
  return Array.isArray(data?.items) ? data.items : [];
}

/**
 * Downloads a binary file from the cloud library as Uint8Array.
 */
export async function downloadCloudFileBytes(
  relayUrl: string | undefined,
  fileUrl: string,
): Promise<Uint8Array> {
  const resolved = resolveTemplateAssetUrl(relayUrl, fileUrl);
  if (!resolved) throw new Error('Invalid file URL');
  const res = await fetchWithTimeout(resolved);
  if (!res.ok) throw new Error(`Download failed (${res.status})`);
  return new Uint8Array(await res.arrayBuffer());
}

/**
 * Downloads and parses a JSON file from the cloud library.
 */
export async function downloadCloudFileJson<T = unknown>(
  relayUrl: string | undefined,
  fileUrl: string,
): Promise<T> {
  const resolved = resolveTemplateAssetUrl(relayUrl, fileUrl);
  if (!resolved) throw new Error('Invalid file URL');
  const res = await fetchWithTimeout(resolved, { cache: 'no-store' });
  if (!res.ok) throw new Error(`Download failed (${res.status})`);
  return (await res.json()) as T;
}
