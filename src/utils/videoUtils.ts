import type { CanvasElement, SlideBlock } from '../../shared/types';

export const VIDEO_EXTENSIONS = ['.mp4', '.webm', '.mov', '.m4v', '.mkv', '.ogv'] as const;

export const VIDEO_FILE_ACCEPT =
  'video/mp4,video/webm,video/quicktime,video/x-matroska,video/ogg,.mp4,.webm,.mov,.m4v,.mkv,.ogv';

export const MAX_VIDEO_FILE_BYTES = 500 * 1024 * 1024; // 500 MB

export interface ParsedYouTubeUrl {
  videoId: string;
  startSec: number;
  canonicalUrl: string;
  thumbnailUrl: string;
}

const YOUTUBE_ID_RE = /^[a-zA-Z0-9_-]{11}$/;

/**
 * Parses a YouTube time parameter like "90", "90s", "1m30s", or "1h2m3s" into seconds.
 */
export function parseYouTubeTimeParam(raw: string | null | undefined): number {
  if (!raw) return 0;
  const trimmed = raw.trim();
  if (/^\d+$/.test(trimmed)) {
    return Math.max(0, Number(trimmed));
  }
  const hms = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/i.exec(trimmed);
  if (!hms) return 0;
  const hours = Number(hms[1] ?? 0);
  const mins = Number(hms[2] ?? 0);
  const secs = Number(hms[3] ?? 0);
  const total = hours * 3600 + mins * 60 + secs;
  return Number.isFinite(total) && total > 0 ? total : 0;
}

/**
 * Extracts a YouTube video ID and optional start timestamp from watch, youtu.be,
 * shorts, live, or embed URLs. Returns null if the input is not a valid YouTube video URL.
 */
export function parseYouTubeUrl(rawInput: string): ParsedYouTubeUrl | null {
  const trimmed = rawInput.trim();
  if (!trimmed) return null;

  let candidate = trimmed;
  if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(candidate)) {
    candidate = `https://${candidate}`;
  }

  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return null;
  }

  const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
  let videoId = '';

  if (host === 'youtu.be') {
    videoId = parsed.pathname.split('/').filter(Boolean)[0] ?? '';
  } else if (
    host === 'youtube.com' ||
    host === 'm.youtube.com' ||
    host === 'music.youtube.com' ||
    host === 'youtube-nocookie.com'
  ) {
    const segments = parsed.pathname.split('/').filter(Boolean);
    if (segments[0] === 'watch' || parsed.searchParams.has('v')) {
      videoId = parsed.searchParams.get('v') ?? '';
    } else if (
      segments.length >= 2 &&
      (segments[0] === 'embed' || segments[0] === 'shorts' || segments[0] === 'live' || segments[0] === 'v')
    ) {
      videoId = segments[1] ?? '';
    }
  } else {
    return null;
  }

  if (!YOUTUBE_ID_RE.test(videoId)) return null;

  const startSec =
    parseYouTubeTimeParam(parsed.searchParams.get('start')) ||
    parseYouTubeTimeParam(parsed.searchParams.get('t'));

  return {
    videoId,
    startSec,
    canonicalUrl:
      startSec > 0
        ? `https://www.youtube.com/watch?v=${videoId}&t=${startSec}s`
        : `https://www.youtube.com/watch?v=${videoId}`,
    thumbnailUrl: getYouTubeThumbnailUrl(videoId)
  };
}

export function getYouTubeThumbnailUrl(videoId: string): string {
  return `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
}

export interface BuildYouTubeEmbedOptions {
  videoId: string;
  autoplay?: boolean;
  mute?: boolean;
  loop?: boolean;
  controls?: boolean;
  startSec?: number;
}

/**
 * Builds a YouTube embed iframe URL with JS API enabled so live playback
 * (play, pause, mute, seek) can be controlled via postMessage without reloading.
 */
export function buildYouTubeEmbedUrl({
  videoId,
  autoplay = false,
  mute = false,
  loop = false,
  controls = false,
  startSec = 0
}: BuildYouTubeEmbedOptions): string {
  const params = new URLSearchParams({
    enablejsapi: '1',
    autoplay: autoplay ? '1' : '0',
    mute: mute ? '1' : '0',
    controls: controls ? '1' : '0',
    rel: '0',
    modestbranding: '1',
    playsinline: '1',
    iv_load_policy: '3'
  });

  if (
    typeof window !== 'undefined' &&
    (window.location.protocol === 'http:' || window.location.protocol === 'https:')
  ) {
    params.set('origin', window.location.origin);
  }
  if (loop) {
    params.set('loop', '1');
    params.set('playlist', videoId);
  }
  if (startSec > 0) {
    params.set('start', String(Math.floor(startSec)));
  }

  return `https://www.youtube.com/embed/${videoId}?${params.toString()}`;
}

export function isSupportedVideoFile(file: File): boolean {
  const lower = file.name.toLowerCase();
  if (VIDEO_EXTENSIONS.some((ext) => lower.endsWith(ext))) {
    return true;
  }
  return (
    file.type === 'video/mp4' ||
    file.type === 'video/webm' ||
    file.type === 'video/quicktime' ||
    file.type === 'video/x-matroska' ||
    file.type === 'video/ogg'
  );
}

export function validateVideoFile(file: File): string | null {
  if (!isSupportedVideoFile(file)) {
    return 'Unsupported video format. Use MP4, WebM, MOV, M4V, MKV, or OGV.';
  }
  if (file.size > MAX_VIDEO_FILE_BYTES) {
    return `Video file exceeds the ${MAX_VIDEO_FILE_BYTES / (1024 * 1024)} MB limit.`;
  }
  return null;
}

/**
 * Probes a video URL's natural pixel dimensions without blocking indefinitely.
 */
export function probeVideoDimensions(
  videoUrl: string
): Promise<{ width: number; height: number }> {
  return new Promise((resolve) => {
    const video = document.createElement('video');
    let settled = false;
    const finish = (width: number, height: number) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      video.removeAttribute('src');
      video.load();
      resolve({ width, height });
    };
    const timer = window.setTimeout(() => finish(1920, 1080), 3000);
    video.preload = 'metadata';
    video.muted = true;
    video.playsInline = true;
    video.onloadedmetadata = () => {
      finish(video.videoWidth || 1920, video.videoHeight || 1080);
    };
    video.onerror = () => finish(1920, 1080);
    video.src = videoUrl;
  });
}

export function getBlockVideoElements(block: SlideBlock | null | undefined): CanvasElement[] {
  return (block?.canvasElements ?? []).filter((el) => el.kind === 'video');
}
