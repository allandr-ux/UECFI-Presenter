import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Play, Video } from 'lucide-react';
import type { CanvasElement, LiveVideoControlState } from '../../shared/types';
import { buildYouTubeEmbedUrl, getYouTubeThumbnailUrl } from '../utils/videoUtils';

export type VideoRenderMode = 'live' | 'monitor' | 'editor' | 'thumbnail';

interface CanvasVideoElementProps {
  element: CanvasElement;
  mode?: VideoRenderMode;
  liveVideoState?: LiveVideoControlState;
  editorPreviewPlaying?: boolean;
  onVideoProgress?: (currentTimeSec: number, durationSec: number, playing: boolean) => void;
}

function postYouTubeCommand(
  iframe: HTMLIFrameElement | null,
  func: string,
  args: Array<number | string | boolean> = []
) {
  if (!iframe?.contentWindow) return;
  try {
    iframe.contentWindow.postMessage(
      JSON.stringify({ event: 'command', func, args }),
      '*'
    );
  } catch {
    // Ignore cross-origin postMessage errors before iframe readiness
  }
}

/**
 * Renders a video element on a slide (`file` via HTML5 <video> or `youtube` via <iframe>).
 * - 'live': Fullscreen Main Screen output (never autoplays; operator triggers Play manually).
 * - 'monitor': Operator Live Monitor / Overflow / Remote Viewer (always muted to avoid echo).
 * - 'editor': Slide Builder canvas (pointerEvents: none so move/resize/rotate always work).
 * - 'thumbnail': Slide grid cards / filmstrip (static thumbnail / metadata frame, never autoplays).
 */
export const CanvasVideoElement: React.FC<CanvasVideoElementProps> = ({
  element,
  mode = 'thumbnail',
  liveVideoState,
  editorPreviewPlaying = false,
  onVideoProgress
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const lastSeqRef = useRef<number>(-1);
  const lastEditorPlayingRef = useRef<boolean>(false);
  const [loadError, setLoadError] = useState(false);

  const isYouTube = element.videoKind === 'youtube' && Boolean(element.youtubeId);
  const isPlayingMode = mode === 'live' || mode === 'monitor';
  const startSec = Math.max(0, element.videoStartSec ?? 0);
  // Never autoplay in live/monitor/thumbnail modes; operator starts playback manually.
  const shouldAutoplay = mode === 'editor' && editorPreviewPlaying;

  const effectiveMuted =
    mode === 'thumbnail'
      ? true
      : mode === 'monitor'
        ? true
        : mode === 'editor'
          ? Boolean(element.videoMuted)
          : liveVideoState?.muted ?? Boolean(element.videoMuted);

  const latestLiveStateRef = useRef({
    playing: Boolean(liveVideoState?.playing),
    muted: effectiveMuted,
    startSec
  });
  latestLiveStateRef.current = {
    playing: Boolean(liveVideoState?.playing),
    muted: effectiveMuted,
    startSec
  };

  const objectFit = element.videoObjectFit ?? 'contain';
  const flipTransform =
    element.flipX || element.flipY
      ? `scale(${element.flipX ? -1 : 1}, ${element.flipY ? -1 : 1})`
      : undefined;

  useEffect(() => {
    setLoadError(false);
    lastSeqRef.current = liveVideoState?.commandSeq ?? -1;
  }, [element.id, element.videoSrc, element.youtubeId, mode]);

  // Keep local <video> muted property synced reliably across React renders
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = effectiveMuted;
  }, [effectiveMuted, element.videoSrc, mode]);

  // Listen for YouTube iframe player 'onReady' event to sync pending play/mute state
  useEffect(() => {
    if (!isYouTube || !isPlayingMode) return;
    const handleMessage = (event: MessageEvent) => {
      if (event.source !== iframeRef.current?.contentWindow) return;
      if (typeof event.data !== 'string') return;
      try {
        const payload = JSON.parse(event.data) as { event?: string };
        if (payload.event === 'onReady') {
          const iframe = iframeRef.current;
          const cur = latestLiveStateRef.current;
          if (mode === 'monitor' || cur.muted) {
            postYouTubeCommand(iframe, 'mute');
          } else {
            postYouTubeCommand(iframe, 'unMute');
          }
          if (cur.playing) {
            postYouTubeCommand(iframe, 'playVideo');
          }
        }
      } catch {
        // Ignore non-JSON postMessages
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [isYouTube, isPlayingMode, mode]);

  // Editor preview toggle for local video files
  useEffect(() => {
    if (mode !== 'editor' || isYouTube) return;
    const video = videoRef.current;
    if (!video) return;
    if (editorPreviewPlaying && !lastEditorPlayingRef.current) {
      if (startSec > 0 && video.currentTime < startSec) {
        video.currentTime = startSec;
      }
      void video.play().catch(() => {});
    } else if (!editorPreviewPlaying && lastEditorPlayingRef.current) {
      video.pause();
    }
    lastEditorPlayingRef.current = editorPreviewPlaying;
  }, [mode, isYouTube, editorPreviewPlaying, startSec]);

  // Apply live playback commands (play, pause, restart, seek, mute) from OperatorConsole
  useEffect(() => {
    if (!isPlayingMode || !liveVideoState) return;
    if (liveVideoState.commandSeq === lastSeqRef.current) return;
    lastSeqRef.current = liveVideoState.commandSeq;

    if (isYouTube) {
      const iframe = iframeRef.current;
      if (liveVideoState.action === 'restart') {
        postYouTubeCommand(iframe, 'seekTo', [startSec, true]);
        postYouTubeCommand(iframe, 'playVideo');
      } else if (liveVideoState.action === 'seek' && typeof liveVideoState.seekTimeSec === 'number') {
        postYouTubeCommand(iframe, 'seekTo', [liveVideoState.seekTimeSec, true]);
      } else if (liveVideoState.action === 'mute' && mode === 'live') {
        postYouTubeCommand(iframe, effectiveMuted ? 'mute' : 'unMute');
      } else if (liveVideoState.playing) {
        postYouTubeCommand(iframe, 'playVideo');
      } else {
        postYouTubeCommand(iframe, 'pauseVideo');
      }
      return;
    }

    const video = videoRef.current;
    if (!video) return;
    if (liveVideoState.action === 'restart') {
      video.currentTime = startSec;
      void video.play().catch(() => {});
    } else if (liveVideoState.action === 'seek' && typeof liveVideoState.seekTimeSec === 'number') {
      video.currentTime = Math.max(0, liveVideoState.seekTimeSec);
    } else if (liveVideoState.playing) {
      void video.play().catch(() => {});
    } else {
      video.pause();
    }
  }, [isPlayingMode, isYouTube, liveVideoState, mode, effectiveMuted, startSec]);

  // Build stable embed URL so live play/pause/mute commands use postMessage without reloading iframe
  const initialYouTubeEmbedUrl = useMemo(() => {
    if (!isYouTube || !element.youtubeId) return '';
    return buildYouTubeEmbedUrl({
      videoId: element.youtubeId,
      autoplay: mode === 'editor',
      mute: mode === 'monitor' ? true : Boolean(element.videoMuted),
      loop: Boolean(element.videoLoop),
      controls: mode === 'live' && Boolean(element.videoShowControls),
      startSec
    });
    // Intentionally exclude liveVideoState so commands use postMessage instead of reloading iframe
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    isYouTube,
    element.id,
    element.youtubeId,
    element.videoLoop,
    element.videoMuted,
    element.videoShowControls,
    startSec,
    mode
  ]);

  if (isYouTube && element.youtubeId) {
    const showThumbnailOnly =
      mode === 'thumbnail' || (mode === 'editor' && !editorPreviewPlaying);

    if (showThumbnailOnly) {
      return (
        <div
          style={{
            width: '100%',
            height: '100%',
            position: 'relative',
            background: '#090d16',
            overflow: 'hidden',
            pointerEvents: 'none',
            transform: flipTransform
          }}
        >
          <img
            src={getYouTubeThumbnailUrl(element.youtubeId)}
            alt={element.name || 'YouTube Video'}
            style={{
              width: '100%',
              height: '100%',
              objectFit,
              display: 'block'
            }}
          />
          <div
            style={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              background: 'rgba(0, 0, 0, 0.24)'
            }}
          >
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: mode === 'thumbnail' ? '26px' : '52px',
                height: mode === 'thumbnail' ? '18px' : '36px',
                borderRadius: mode === 'thumbnail' ? '5px' : '10px',
                background: '#dc2626',
                color: '#ffffff',
                boxShadow: '0 4px 14px rgba(0,0,0,0.45)'
              }}
            >
              <Play size={mode === 'thumbnail' ? 11 : 20} fill="currentColor" />
            </div>
          </div>
          {mode === 'editor' && (
            <div
              style={{
                position: 'absolute',
                left: '8px',
                bottom: '8px',
                borderRadius: '6px',
                background: 'rgba(15, 23, 42, 0.82)',
                color: '#f8fafc',
                padding: '3px 8px',
                fontSize: '11px',
                fontWeight: 700,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px'
              }}
            >
              <span>YouTube</span>
              {startSec > 0 && <span style={{ opacity: 0.75 }}>@{startSec}s</span>}
            </div>
          )}
        </div>
      );
    }

    return (
      <div
        style={{
          width: '100%',
          height: '100%',
          position: 'relative',
          background: '#000000',
          overflow: 'hidden',
          pointerEvents: mode === 'live' && element.videoShowControls ? 'auto' : 'none',
          transform: flipTransform
        }}
      >
        <iframe
          ref={iframeRef}
          src={initialYouTubeEmbedUrl}
          title={element.name || 'YouTube Video'}
          referrerPolicy="strict-origin-when-cross-origin"
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
          onLoad={() => {
            const iframe = iframeRef.current;
            if (!iframe?.contentWindow) return;
            try {
              iframe.contentWindow.postMessage(
                JSON.stringify({ event: 'listening', id: element.id }),
                '*'
              );
            } catch {
              // Ignore
            }
            const cur = latestLiveStateRef.current;
            if (mode === 'monitor' || cur.muted) {
              postYouTubeCommand(iframe, 'mute');
            } else if (mode === 'live') {
              postYouTubeCommand(iframe, 'unMute');
            }
            if (isPlayingMode && cur.playing) {
              postYouTubeCommand(iframe, 'playVideo');
            }
          }}
          style={{
            width: '100%',
            height: '100%',
            border: 0,
            display: 'block',
            pointerEvents: mode === 'live' && element.videoShowControls ? 'auto' : 'none'
          }}
        />
      </div>
    );
  }

  if (!element.videoSrc) {
    return (
      <div
        style={{
          width: '100%',
          height: '100%',
          background: '#0f172a',
          color: '#94a3b8',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: '12px',
          pointerEvents: 'none'
        }}
      >
        <Video size={18} />
      </div>
    );
  }

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        position: 'relative',
        background: '#000000',
        overflow: 'hidden',
        pointerEvents: mode === 'live' && element.videoShowControls ? 'auto' : 'none'
      }}
    >
      {loadError ? (
        <div
          style={{
            width: '100%',
            height: '100%',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '6px',
            color: '#cbd5e1',
            background: '#0f172a',
            fontSize: '12px',
            padding: '8px',
            textAlign: 'center'
          }}
        >
          <Video size={20} />
          <span>Video unavailable</span>
        </div>
      ) : (
        <video
          ref={videoRef}
          src={element.videoSrc}
          autoPlay={shouldAutoplay}
          loop={Boolean(element.videoLoop)}
          muted={effectiveMuted}
          playsInline
          controls={mode === 'live' && Boolean(element.videoShowControls)}
          preload={mode === 'thumbnail' ? 'metadata' : 'auto'}
          onLoadedMetadata={(e) => {
            const v = e.currentTarget;
            v.muted = effectiveMuted;
            if (startSec > 0 && v.currentTime < startSec) {
              v.currentTime = startSec;
            }
            if (shouldAutoplay || (isPlayingMode && latestLiveStateRef.current.playing)) {
              void v.play().catch(() => {});
            }
            onVideoProgress?.(
              v.currentTime || 0,
              Number.isFinite(v.duration) ? v.duration : 0,
              !v.paused && !v.ended
            );
          }}
          onTimeUpdate={(e) => {
            if (!onVideoProgress) return;
            const v = e.currentTarget;
            onVideoProgress(
              v.currentTime || 0,
              Number.isFinite(v.duration) ? v.duration : 0,
              !v.paused && !v.ended
            );
          }}
          onPlay={(e) => {
            if (!onVideoProgress) return;
            const v = e.currentTarget;
            onVideoProgress(v.currentTime || 0, Number.isFinite(v.duration) ? v.duration : 0, true);
          }}
          onPause={(e) => {
            if (!onVideoProgress) return;
            const v = e.currentTarget;
            onVideoProgress(v.currentTime || 0, Number.isFinite(v.duration) ? v.duration : 0, false);
          }}
          onEnded={(e) => {
            if (!onVideoProgress) return;
            const v = e.currentTarget;
            onVideoProgress(v.currentTime || 0, Number.isFinite(v.duration) ? v.duration : 0, false);
          }}
          onError={() => setLoadError(true)}
          style={{
            width: '100%',
            height: '100%',
            objectFit,
            display: 'block',
            transform: flipTransform,
            pointerEvents: mode === 'live' && element.videoShowControls ? 'auto' : 'none'
          }}
        />
      )}

      {(mode === 'thumbnail' || (mode === 'editor' && !editorPreviewPlaying)) && !loadError && (
        <div
          style={{
            position: 'absolute',
            left: mode === 'thumbnail' ? '50%' : '8px',
            top: mode === 'thumbnail' ? '50%' : undefined,
            bottom: mode === 'thumbnail' ? undefined : '8px',
            transform: mode === 'thumbnail' ? 'translate(-50%, -50%)' : undefined,
            borderRadius: mode === 'thumbnail' ? '999px' : '6px',
            background: 'rgba(15, 23, 42, 0.78)',
            color: '#f8fafc',
            padding: mode === 'thumbnail' ? '4px' : '3px 8px',
            fontSize: '11px',
            fontWeight: 700,
            display: 'inline-flex',
            alignItems: 'center',
            gap: '4px',
            pointerEvents: 'none'
          }}
        >
          <Play size={mode === 'thumbnail' ? 10 : 12} fill="currentColor" />
          {mode === 'editor' && <span>Video{element.videoLoop ? ' • Loop' : ''}</span>}
        </div>
      )}
    </div>
  );
};
