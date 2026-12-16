import type { CanvasElement, SlideBlock } from "../../../shared/types";

export const THEME_PRESETS = [
  { name: 'Deep Navy', value: 'linear-gradient(135deg, #0f172a 0%, #1e3a8a 100%)' },
  { name: 'Royal Indigo', value: 'linear-gradient(135deg, #1e1b4b 0%, #312e81 100%)' },
  { name: 'Sanctuary Emerald', value: 'linear-gradient(135deg, #111827 0%, #064e3b 100%)' },
  { name: 'Midnight Slate', value: 'linear-gradient(135deg, #090d16 0%, #1e293b 100%)' },
  { name: 'Warm Crimson', value: 'linear-gradient(135deg, #1f1018 0%, #7f1d1d 100%)' }
];

export function isAspectRatioLocked(el: CanvasElement): boolean {
  if (el.kind === 'image' || el.kind === 'video' || el.kind === 'participantWidget') return true;
  if (el.kind === 'shape') return false;
  if (el.kind === 'frame') {
    const f = el.frameShape ?? 'circle';
    return (
      f === 'circle' ||
      f === 'square' ||
      f === 'heart' ||
      f === 'star' ||
      f === 'hexagon' ||
      f === 'diamond'
    );
  }
  return false;
}

export function createBlankSlideBlock(index: number, background: string): SlideBlock {
  return {
    id: `blk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    label: `Slide ${index + 1}`,
    lines: [],
    background,
    canvasElements: []
  };
}

export function createDefaultSlideBlock(index: number): SlideBlock {
  return {
    id: `blk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    label: `Slide ${index + 1}`,
    lines: ['Welcome to UECFI'],
    canvasElements: [
      {
        id: `el-${Date.now()}-1`,
        kind: 'text',
        x: 10,
        y: 34,
        width: 80,
        height: 28,
        zIndex: 2,
        text: 'Welcome to UECFI',
        fontSize: 78,
        fontWeight: '800',
        color: '#ffffff',
        textAlign: 'center'
      }
    ]
  };
}

export function blockToCanvasElements(block: SlideBlock): CanvasElement[] {
  if (block.canvasElements && block.canvasElements.length > 0) {
    return block.canvasElements.map((el) => ({ ...el }));
  }
  const joinedLines = (block.lines ?? []).join('\n').trim();
  if (!joinedLines) {
    return [];
  }
  return [
    {
      id: `el-${Date.now()}-converted`,
      kind: 'text',
      x: 10,
      y: 28,
      width: 80,
      height: 44,
      zIndex: 1,
      text: joinedLines,
      fontSize: 64,
      fontWeight: '700',
      color: '#ffffff',
      textAlign: 'center'
    }
  ];
}

export const SECTION_TITLE_CLS =
  'text-[0.72rem] font-bold uppercase tracking-[0.06em] text-text-secondary';

export const FIELD_LABEL_CLS = 'flex flex-col gap-1 text-[0.74rem] font-semibold text-text-secondary';

export const INPUT_CLS =
  'w-full rounded-[7px] border border-subtle bg-app px-2 py-1.5 font-[inherit] text-[0.82rem] text-text-primary focus:border-accent focus:outline-none';

export const BTN_CLS =
  'inline-flex items-center justify-center gap-[5px] rounded-[7px] border border-subtle bg-panel-elevated px-2.5 py-1.5 text-[0.78rem] font-semibold transition-colors';
