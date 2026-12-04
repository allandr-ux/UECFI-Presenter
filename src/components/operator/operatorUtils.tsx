import React, { useEffect, useRef } from "react";
import { BookOpen, FileText, Music, Presentation } from "lucide-react";
import type { ContentType, ProgramItem } from "../../../shared/types";
import { cn } from "../../utils/cn";

export const BIBLE_IMPORT_PROMPT_DISMISSED_KEY = 'uecfi_bible_import_prompt_dismissed_v1';

export function getTypeIcon(type: ContentType) {
  switch (type) {
    case 'song':
      return <Music size={14} />;
    case 'verse':
      return <BookOpen size={14} />;
    case 'slide':
      return <Presentation size={14} />;
    case 'programItem':
      return <FileText size={14} />;
  }
}

/**
 * Hidden audio element used for LIVE remote participant output (System Default)
 * and operator "Listen" monitoring (routable to a specific output device like headphones via setSinkId).
 */
export const ParticipantMonitorAudio: React.FC<{
  stream?: MediaStream;
  muted: boolean;
  sinkId?: string;
}> = ({ stream, muted, sinkId }) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    const el = audioRef.current as (HTMLAudioElement & {
      setSinkId?: (deviceId: string) => Promise<void>;
    }) | null;
    if (!el) return;

    let cancelled = false;

    const configureAndPlay = async () => {
      // Wrap only audio tracks in a dedicated MediaStream so Chromium/macOS
      // routes this <audio> element independently from muted <video> previews.
      const audioTracks = stream?.getAudioTracks() ?? [];
      const audioOnlyStream = audioTracks.length > 0 ? new MediaStream(audioTracks) : null;
      el.srcObject = audioOnlyStream;
      el.muted = muted;

      if (typeof el.setSinkId === 'function') {
        try {
          await el.setSinkId(sinkId || 'default');
        } catch (err) {
          console.warn('[Audio] setSinkId failed for device:', sinkId || 'default', err);
        }
      }

      if (!cancelled && audioOnlyStream && !muted) {
        el.play().catch(() => {});
      }
    };

    void configureAndPlay();
    return () => {
      cancelled = true;
    };
  }, [stream, muted, sinkId]);

  return <audio ref={audioRef} autoPlay playsInline muted={muted} style={{ display: 'none' }} />;
};

export function generateCentroCode(): string {
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  let suffix = '';
  for (let i = 0; i < 5; i++) {
    suffix += letters[Math.floor(Math.random() * letters.length)];
  }
  return `UECFI-${suffix}`;
}

export const DEFAULT_ATTENTION_SLIDE: ProgramItem = {
  id: 'attention-slide-default',
  title: 'Attention Screen',
  subtitle: 'Attention',
  type: 'slide',
  themeBackground: 'radial-gradient(circle at center, #272013 0%, #090d16 100%)',
  blocks: [
    {
      id: 'attention-block-silence',
      label: 'Silence & Focus',
      lines: ['PLEASE KEEP SILENT', 'Let us observe silence and focus on the service'],
      canvasElements: [
        {
          id: 'attention-silence-title',
          kind: 'text',
          x: 8,
          y: 34,
          width: 84,
          height: 18,
          zIndex: 1,
          anchor: 'center',
          text: 'PLEASE KEEP SILENT',
          fontSize: 72,
          fontWeight: '800',
          color: '#fef3c7',
          letterSpacing: 0.06,
          textAlign: 'center'
        },
        {
          id: 'attention-silence-sub',
          kind: 'text',
          x: 12,
          y: 54,
          width: 76,
          height: 14,
          zIndex: 1,
          anchor: 'center',
          text: 'Let us observe silence and focus on the service',
          fontSize: 34,
          fontWeight: '600',
          color: '#fde68a',
          textAlign: 'center'
        }
      ]
    },
    {
      id: 'attention-block-vehicle',
      label: 'Vehicle Notice',
      lines: ['VEHICLE NOTICE', 'Attention: Please check your parked vehicle'],
      canvasElements: [
        {
          id: 'attention-vehicle-title',
          kind: 'text',
          x: 8,
          y: 34,
          width: 84,
          height: 18,
          zIndex: 1,
          anchor: 'center',
          text: 'VEHICLE NOTICE',
          fontSize: 72,
          fontWeight: '800',
          color: '#fef3c7',
          letterSpacing: 0.06,
          textAlign: 'center'
        },
        {
          id: 'attention-vehicle-sub',
          kind: 'text',
          x: 12,
          y: 54,
          width: 76,
          height: 14,
          zIndex: 1,
          anchor: 'center',
          text: 'Attention: Please check your parked vehicle',
          fontSize: 34,
          fontWeight: '600',
          color: '#fde68a',
          textAlign: 'center'
        }
      ]
    }
  ]
};

export const POPUP_MENU_CLS =
  'absolute top-[calc(100%+4px)] right-0 z-40 flex min-w-[150px] flex-col gap-0.5 rounded-lg border border-subtle bg-panel p-1 shadow-[0_10px_28px_rgba(0,0,0,0.55)]';

export const MENU_ITEM_BTN_CLS =
  'flex items-center gap-[7px] whitespace-nowrap rounded-md border-0 bg-transparent px-[9px] py-1.5 text-left text-[0.76rem] font-semibold text-text-primary transition-colors hover:bg-hover';

export const CREATE_BTN_CLS =
  'inline-flex flex-1 items-center justify-center gap-1 rounded-md border border-subtle bg-panel-elevated px-1.5 py-[5px] text-[0.73rem] font-semibold transition-colors';

export function miniIconBtnCls(disabled: boolean): string {
  return cn(
    'inline-flex rounded-[5px] border border-subtle bg-transparent p-1 transition-colors hover:bg-hover',
    disabled && 'opacity-35'
  );
}

export const COL_DIVIDER_CLS = 'w-[5px] cursor-col-resize bg-subtle';

export const PANEL_HEADER_CLS =
  'flex items-center justify-between border-b border-subtle bg-panel px-3 py-2.5 text-[0.8rem] font-bold text-text-secondary';

export function toolbarBtnCls(active: boolean, tone: 'blue' | 'amber' | 'red' = 'blue'): string {
  return cn(
    'inline-flex items-center gap-1.5 rounded-lg border px-[11px] py-1.5 text-[0.8rem] font-semibold transition-colors',
    !active && 'border-subtle bg-panel-elevated hover:bg-hover',
    active && tone === 'blue' && 'border-blue-500 bg-blue-500/15',
    active && tone === 'amber' && 'border-amber-500 bg-amber-500/15',
    active && tone === 'red' && 'border-red-500 bg-red-500/15'
  );
}
