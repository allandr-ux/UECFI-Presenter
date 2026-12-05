import React from "react";
import { Play, RotateCw, SlidersHorizontal } from "lucide-react";
import type { CanvasAnimationType, CanvasElement } from "../../../shared/types";
import { CANVAS_ANIMATION_PRESETS, isLoopAnimation } from "../../utils/canvasAnimations";
import { cn } from "../../utils/cn";
import { FIELD_LABEL_CLS } from "./slideBuilderUtils";

interface AnimateDrawerProps {
  selectedEl: CanvasElement | null;
  updateSelectedEl: (patch: Partial<CanvasElement>) => void;
  setAnimReplayNonce: React.Dispatch<React.SetStateAction<number>>;
}

export const AnimateDrawer: React.FC<AnimateDrawerProps> = ({
  selectedEl,
  updateSelectedEl,
  setAnimReplayNonce
}) => {
  return (
                  <div className="flex flex-col gap-3">
                    {!selectedEl ? (
                      <div className="rounded-[10px] border border-dashed border-subtle p-3 text-center text-[0.76rem] text-text-muted">
                        Select an element on the slide to add entrance or motion animations.
                      </div>
                    ) : (() => {
                        const activeAnim = selectedEl.animation ?? 'none';
                        const activePreset = CANVAS_ANIMATION_PRESETS.find(
                          (p) => p.id === activeAnim
                        );
                        const isLoop = isLoopAnimation(selectedEl.animation);
                        const entranceList = CANVAS_ANIMATION_PRESETS.filter(
                          (p) => p.group === 'none' || p.group === 'entrance'
                        );
                        const loopList = CANVAS_ANIMATION_PRESETS.filter(
                          (p) => p.group === 'loop'
                        );

                        const chunkRows = <T,>(items: T[], size = 3): T[][] => {
                          const rows: T[][] = [];
                          for (let i = 0; i < items.length; i += size) {
                            rows.push(items.slice(i, i + size));
                          }
                          return rows;
                        };

                        const renderCardPreview = (id: CanvasAnimationType, active: boolean) => {
                          const fg = active
                            ? 'text-violet-700 dark:text-violet-200'
                            : 'text-violet-600 dark:text-violet-400';
                          if (id === 'none') {
                            return <span className="text-[0.8rem] font-semibold text-text-muted">None</span>;
                          }
                          if (id === 'fadeIn') {
                            return <span className={cn('text-[0.95rem] font-extrabold opacity-65', fg)}>ABC</span>;
                          }
                          if (id === 'rise') {
                            return <span className={cn('text-[0.95rem] font-extrabold', fg)}>↑ ABC</span>;
                          }
                          if (id === 'slideLeft') {
                            return <span className={cn('text-[0.95rem] font-extrabold', fg)}>← ABC</span>;
                          }
                          if (id === 'slideRight') {
                            return <span className={cn('text-[0.95rem] font-extrabold', fg)}>ABC →</span>;
                          }
                          if (id === 'pop') {
                            return <span className={cn('text-[1.05rem] font-black tracking-tight', fg)}>A<span className="text-[1.2rem]">B</span>C</span>;
                          }
                          if (id === 'smokeDissolve') {
                            return (
                              <span className={cn('text-[0.92rem] font-bold tracking-wider', fg)} style={{ filter: 'blur(0.7px)' }}>
                                A<span className="opacity-65">B</span><span className="opacity-35">C</span>
                              </span>
                            );
                          }
                          if (id === 'maskRise') {
                            return (
                              <span className={cn('inline-block overflow-hidden border-b border-current/40 pb-0.5 text-[0.92rem] font-serif font-semibold', fg)}>
                                <span className="inline-block translate-y-[2px]">ABC</span>
                              </span>
                            );
                          }
                          if (id === 'vaporHaze') {
                            return (
                              <span className={cn('text-[0.92rem] font-bold italic opacity-75', fg)} style={{ filter: 'blur(1px)' }}>
                                VAPOR
                              </span>
                            );
                          }
                          if (id === 'squishy') {
                            return (
                              <span className={cn('text-[0.95rem] font-extrabold', fg)}>
                                <span className="inline-block scale-x-110 scale-y-90">A</span>
                                <span className="inline-block -translate-y-0.5 scale-x-95 scale-y-110">B</span>
                                <span className="inline-block">C</span>
                              </span>
                            );
                          }
                          if (id === 'powerOn') {
                            return (
                              <span className={cn('text-[0.95rem] font-black', fg)}>
                                <span className="opacity-30">A</span>
                                <span className="text-violet-950 drop-shadow-[0_0_6px_rgba(124,58,237,0.6)] dark:text-white dark:drop-shadow-[0_0_6px_#fff]">B</span>
                                <span>C</span>
                              </span>
                            );
                          }
                          if (id === 'ripple') {
                            return (
                              <span className={cn('text-[0.95rem] font-extrabold', fg)}>
                                <span className="inline-block translate-y-[1px]">A</span>
                                <span className="inline-block -translate-y-[3px]">B</span>
                                <span className="inline-block translate-y-[1px]">C</span>
                              </span>
                            );
                          }
                          if (id === 'wobble3d') {
                            return (
                              <span
                                className={cn('inline-block text-[0.95rem] font-black', fg)}
                                style={{
                                  transform: 'perspective(120px) rotateX(18deg) rotateY(-20deg)'
                                }}
                              >
                                ABC
                              </span>
                            );
                          }
                          if (id === 'strokeDraw') {
                            return (
                              <span
                                className={cn('text-[1.1rem] font-semibold', fg)}
                                style={{
                                  fontFamily: "'Caveat', cursive",
                                  color: 'transparent',
                                  WebkitTextStroke: '1px currentColor'
                                }}
                              >
                                Merci
                              </span>
                            );
                          }
                          if (id === 'deconstructed') {
                            return (
                              <span className={cn('relative inline-block text-[0.95rem] font-bold tracking-tight', fg)}>
                                <span className="inline-block translate-x-[2px] opacity-70">AB</span>
                                <span className="inline-block -translate-x-[2px]">C</span>
                              </span>
                            );
                          }
                          if (id === 'spin') {
                            return <RotateCw size={18} className={fg} />;
                          }
                          return <span className={cn('text-[0.95rem] font-extrabold', fg)}>ABC</span>;
                        };

                        const renderInlineOptions = (colIdx: number) => {
                          if (!activePreset || activePreset.id === 'none') return null;
                          const caretLeft = colIdx === 0 ? '16.66%' : colIdx === 1 ? '50%' : '83.33%';
                          return (
                            <div className="relative mt-2 rounded-xl border border-subtle bg-panel-elevated p-3">
                              <div
                                className="absolute -top-1.5 h-3 w-3 -translate-x-1/2 rotate-45 border-t border-l border-subtle bg-panel-elevated"
                                style={{ left: caretLeft }}
                              />
                              <div className="flex flex-col gap-3">
                                <label className={FIELD_LABEL_CLS}>
                                  <span>
                                    Speed / Duration ({(selectedEl.animationDuration ?? activePreset.defaultDuration).toFixed(1)}s)
                                  </span>
                                  <input
                                    type="range"
                                    min={0.3}
                                    max={isLoop ? 14 : 3}
                                    step={0.1}
                                    value={selectedEl.animationDuration ?? activePreset.defaultDuration}
                                    onChange={(e) => {
                                      updateSelectedEl({
                                        animationDuration: Number(e.target.value)
                                      });
                                      setAnimReplayNonce((n) => n + 1);
                                    }}
                                    className="accent-violet-500"
                                  />
                                </label>

                                {!isLoop && (
                                  <label className={FIELD_LABEL_CLS}>
                                    <span>
                                      Start Delay ({(selectedEl.animationDelay ?? 0).toFixed(1)}s)
                                    </span>
                                    <input
                                      type="range"
                                      min={0}
                                      max={3}
                                      step={0.1}
                                      value={selectedEl.animationDelay ?? 0}
                                      onChange={(e) => {
                                        updateSelectedEl({
                                          animationDelay: Number(e.target.value)
                                        });
                                        setAnimReplayNonce((n) => n + 1);
                                      }}
                                      className="accent-violet-500"
                                    />
                                  </label>
                                )}

                                {activePreset.supportsUnit && selectedEl.kind === 'text' && (
                                  <div className="flex flex-col gap-1.5">
                                    <span className="text-[0.74rem] font-semibold text-text-secondary">
                                      Writing Style
                                    </span>
                                    <div className="grid grid-cols-3 gap-1.5">
                                      {(
                                        [
                                          { id: 'character', label: 'Character' },
                                          { id: 'word', label: 'Word' },
                                          { id: 'line', label: 'Line' }
                                        ] as const
                                      ).map((u) => {
                                        const defaultUnit =
                                          activePreset.id === 'maskRise'
                                            ? 'line'
                                            : 'character';
                                        const active =
                                          (selectedEl.animationUnit ?? defaultUnit) === u.id;
                                        return (
                                          <button
                                            key={u.id}
                                            type="button"
                                            onClick={() => {
                                              updateSelectedEl({ animationUnit: u.id });
                                              setAnimReplayNonce((n) => n + 1);
                                            }}
                                            className={cn(
                                              'cursor-pointer rounded-lg border py-1.5 text-[0.72rem] font-semibold transition-colors',
                                              active
                                                ? 'border-violet-500 bg-violet-500/20 text-violet-700 dark:text-violet-300'
                                                : 'border-subtle bg-panel text-text-primary hover:border-accent/60'
                                            )}
                                          >
                                            {u.label}
                                          </button>
                                        );
                                      })}
                                    </div>
                                  </div>
                                )}

                                {activePreset.directions && activePreset.directions.length > 0 && (
                                  <div className="flex flex-col gap-1.5">
                                    <span className="text-[0.74rem] font-semibold text-text-secondary">
                                      Direction
                                    </span>
                                    <div className="flex gap-1.5">
                                      {activePreset.directions.map((dir) => {
                                        const defaultDir =
                                          selectedEl.animation === 'slideRight'
                                            ? 'right'
                                            : selectedEl.animation === 'slideLeft'
                                              ? 'left'
                                              : 'up';
                                        const active =
                                          (selectedEl.animationDirection ?? defaultDir) === dir;
                                        const arrow =
                                          dir === 'left'
                                            ? '←'
                                            : dir === 'right'
                                              ? '→'
                                              : dir === 'up'
                                                ? '↑'
                                                : '↓';
                                        return (
                                          <button
                                            key={dir}
                                            type="button"
                                            title={`Direction: ${dir}`}
                                            onClick={() => {
                                              updateSelectedEl({ animationDirection: dir });
                                              setAnimReplayNonce((n) => n + 1);
                                            }}
                                            className={cn(
                                              'flex-1 cursor-pointer rounded-lg border py-1.5 text-[0.9rem] font-bold transition-colors',
                                              active
                                                ? 'border-violet-500 bg-violet-500/20 text-violet-700 dark:text-violet-300'
                                                : 'border-subtle bg-panel text-text-primary hover:border-accent/60'
                                            )}
                                          >
                                            {arrow}
                                          </button>
                                        );
                                      })}
                                    </div>
                                  </div>
                                )}

                                {activePreset.supportsIntensity && (
                                  <label className={FIELD_LABEL_CLS}>
                                    <span>
                                      Intensity ({Math.round((selectedEl.animationIntensity ?? 1) * 100)}%)
                                    </span>
                                    <input
                                      type="range"
                                      min={0.3}
                                      max={2}
                                      step={0.1}
                                      value={selectedEl.animationIntensity ?? 1}
                                      onChange={(e) => {
                                        updateSelectedEl({
                                          animationIntensity: Number(e.target.value)
                                        });
                                        setAnimReplayNonce((n) => n + 1);
                                      }}
                                      className="accent-violet-500"
                                    />
                                  </label>
                                )}
                              </div>
                            </div>
                          );
                        };

                        const renderSectionRows = (presets: typeof CANVAS_ANIMATION_PRESETS) =>
                          chunkRows(presets, 3).map((row, rIdx) => {
                            const activeIdx = row.findIndex(
                              (p) => p.id === activeAnim && p.id !== 'none'
                            );
                            return (
                              <div key={`anim-row-${rIdx}`} className="flex flex-col">
                                <div className="grid grid-cols-3 gap-2">
                                  {row.map((p) => {
                                    const active = activeAnim === p.id;
                                    const isSplitAnim =
                                      p.id === 'smokeDissolve' ||
                                      p.id === 'maskRise' ||
                                      p.id === 'powerOn' ||
                                      p.id === 'squishy' ||
                                      p.id === 'ripple';
                                    const incompatibleWithEffect =
                                      (isSplitAnim &&
                                        (selectedEl.textEffect === 'prismSpin' ||
                                          selectedEl.textEffect === 'shimmer' ||
                                          selectedEl.textEffect === 'threeDGlow' ||
                                          selectedEl.textEffect === 'trace' ||
                                          selectedEl.textEffect === 'slideStripes')) ||
                                      (p.id === 'strokeDraw' &&
                                        selectedEl.textEffect !== undefined &&
                                        selectedEl.textEffect !== 'none');
                                    return (
                                      <button
                                        key={p.id}
                                        type="button"
                                        disabled={incompatibleWithEffect}
                                        title={
                                          incompatibleWithEffect
                                            ? 'Not compatible with Prism or Shimmer text effect'
                                            : undefined
                                        }
                                        onClick={() => {
                                          if (incompatibleWithEffect) return;
                                          const isMask = p.id === 'maskRise';
                                          updateSelectedEl({
                                            animation: p.id === 'none' ? undefined : p.id,
                                            animationDuration:
                                              p.id === 'none' ? undefined : p.defaultDuration,
                                            animationDelay:
                                              p.id === 'none'
                                                ? undefined
                                                : selectedEl.animationDelay ?? 0,
                                            ...(isMask && selectedEl.animation !== p.id
                                              ? {
                                                  animationUnit: 'line',
                                                  animationDirection: 'up'
                                                }
                                              : {})
                                          });
                                          setAnimReplayNonce((n) => n + 1);
                                        }}
                                        className={cn(
                                          'flex flex-col items-center gap-1 border-0 bg-transparent p-0',
                                          incompatibleWithEffect
                                            ? 'cursor-not-allowed opacity-40'
                                            : 'cursor-pointer'
                                        )}
                                      >
                                        <div
                                          className={cn(
                                            'relative flex h-[62px] w-full items-center justify-center rounded-[10px] border transition-colors',
                                            active && p.id !== 'none'
                                              ? 'border-violet-500 bg-violet-500/18 ring-1 ring-violet-500 dark:bg-slate-600/75'
                                              : active
                                                ? 'border-violet-500 bg-panel-elevated ring-1 ring-violet-500'
                                                : 'border-subtle bg-panel-elevated hover:border-accent/60'
                                          )}
                                        >
                                          {renderCardPreview(p.id, active)}
                                          {active && p.id !== 'none' && (
                                            <div className="absolute inset-0 flex items-center justify-center rounded-[10px] bg-slate-900/35">
                                              <SlidersHorizontal size={16} className="text-white" />
                                            </div>
                                          )}
                                        </div>
                                        <span className="line-clamp-1 text-center text-[0.68rem] font-medium text-text-secondary">
                                          {p.label.replace(' (Slide Up)', '')}
                                        </span>
                                      </button>
                                    );
                                  })}
                                </div>
                                {activeIdx !== -1 && renderInlineOptions(activeIdx)}
                              </div>
                            );
                          });

                        return (
                          <>
                            <div className="flex items-center justify-between">
                              <span className="text-[0.74rem] font-bold uppercase tracking-wider text-text-secondary">
                                Entrance
                              </span>
                              {activeAnim !== 'none' && (
                                <button
                                  type="button"
                                  onClick={() => setAnimReplayNonce((n) => n + 1)}
                                  className="cursor-pointer rounded-[6px] border border-[rgba(56,189,248,0.45)] bg-[rgba(56,189,248,0.14)] px-2 py-[3px] text-[0.7rem] font-semibold text-[#7dd3fc]"
                                >
                                  Replay
                                </button>
                              )}
                            </div>
                            <div className="flex flex-col gap-2">
                              {renderSectionRows(entranceList)}
                            </div>

                            <span className="pt-1 text-[0.74rem] font-bold uppercase tracking-wider text-text-secondary">
                              Continuous Motion
                            </span>
                            <div className="flex flex-col gap-2">
                              {renderSectionRows(loopList)}
                            </div>
                          </>
                        );
                      })()}
                  </div>
  );
};
