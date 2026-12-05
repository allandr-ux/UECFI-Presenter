import React from "react";
import type { CanvasElement } from "../../../shared/types";
import { cn } from "../../utils/cn";
import { FIELD_LABEL_CLS } from "./slideBuilderUtils";

interface EffectsDrawerProps {
  selectedEl: CanvasElement | null;
  updateSelectedEl: (patch: Partial<CanvasElement>) => void;
}

export const EffectsDrawer: React.FC<EffectsDrawerProps> = ({
  selectedEl,
  updateSelectedEl
}) => {
  return (
                  <div className="flex flex-col gap-3">
                    {selectedEl?.kind !== 'text' ? (
                      <div className="rounded-[10px] border border-dashed border-subtle p-3 text-center text-[0.76rem] text-text-muted">
                        Select a text element on the slide to apply and customize text effects.
                      </div>
                    ) : (
                      <>
                        <div className="grid grid-cols-3 gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              updateSelectedEl({
                                textEffect: 'none',
                                outlineWidth: 0,
                                glowBlur: 0,
                                textShadowEnabled: false
                              })
                            }
                            className={cn(
                              'flex flex-col items-center gap-1 rounded-[10px] border bg-panel-elevated p-2 cursor-pointer transition-colors',
                              (selectedEl.textEffect ?? 'none') === 'none' &&
                                !(selectedEl.outlineWidth && selectedEl.outlineWidth > 0) &&
                                !(selectedEl.glowBlur && selectedEl.glowBlur > 0) &&
                                !selectedEl.textShadowEnabled
                                ? 'border-violet-500 ring-1 ring-violet-500'
                                : 'border-subtle hover:border-accent/60'
                            )}
                          >
                            <span className="text-[1.15rem] font-extrabold text-text-primary">Ag</span>
                            <span className="text-[0.68rem] text-text-secondary">None</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              updateSelectedEl({
                                textShadowEnabled: !selectedEl.textShadowEnabled
                              })
                            }
                            className={cn(
                              'flex flex-col items-center gap-1 rounded-[10px] border bg-panel-elevated p-2 cursor-pointer transition-colors',
                              selectedEl.textShadowEnabled
                                ? 'border-violet-500 ring-1 ring-violet-500'
                                : 'border-subtle hover:border-accent/60'
                            )}
                          >
                            <span
                              className="text-[1.15rem] font-extrabold text-violet-700 dark:text-violet-300"
                              style={{ textShadow: '2px 3px 4px rgba(0,0,0,0.85)' }}
                            >
                              Ag
                            </span>
                            <span className="text-[0.68rem] text-text-secondary">Drop</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              updateSelectedEl({
                                glowBlur: selectedEl.glowBlur && selectedEl.glowBlur > 0 ? 0 : 18
                              })
                            }
                            className={cn(
                              'flex flex-col items-center gap-1 rounded-[10px] border bg-panel-elevated p-2 cursor-pointer transition-colors',
                              selectedEl.glowBlur && selectedEl.glowBlur > 0
                                ? 'border-violet-500 ring-1 ring-violet-500'
                                : 'border-subtle hover:border-accent/60'
                            )}
                          >
                            <span
                              className="text-[1.15rem] font-extrabold text-violet-700 dark:text-violet-300"
                              style={{ textShadow: '0 0 10px #a78bfa' }}
                            >
                              Ag
                            </span>
                            <span className="text-[0.68rem] text-text-secondary">Glow</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              updateSelectedEl({
                                outlineWidth:
                                  selectedEl.outlineWidth && selectedEl.outlineWidth > 0 ? 0 : 4
                              })
                            }
                            className={cn(
                              'flex flex-col items-center gap-1 rounded-[10px] border bg-panel-elevated p-2 cursor-pointer transition-colors',
                              selectedEl.outlineWidth && selectedEl.outlineWidth > 0
                                ? 'border-violet-500 ring-1 ring-violet-500'
                                : 'border-subtle hover:border-accent/60'
                            )}
                          >
                            <span
                              className="text-[1.15rem] font-extrabold text-transparent"
                              style={{ WebkitTextStroke: '1.5px #a78bfa' }}
                            >
                              Ag
                            </span>
                            <span className="text-[0.68rem] text-text-secondary">Outline</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              updateSelectedEl({
                                textEffect:
                                  selectedEl.textEffect === 'rainbow' ? 'none' : 'rainbow'
                              })
                            }
                            className={cn(
                              'flex flex-col items-center gap-1 rounded-[10px] border bg-panel-elevated p-2 cursor-pointer transition-colors',
                              selectedEl.textEffect === 'rainbow'
                                ? 'border-violet-500 ring-1 ring-violet-500'
                                : 'border-subtle hover:border-accent/60'
                            )}
                          >
                            <span className="uecfi-text-rainbow text-[1.15rem] font-extrabold">
                              <span className="uecfi-rainbow-static-char" style={{ ['--char-i' as string]: 0 }}>A</span>
                              <span className="uecfi-rainbow-static-char" style={{ ['--char-i' as string]: 2 }}>g</span>
                            </span>
                            <span className="text-[0.68rem] text-text-secondary">Rainbow</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              updateSelectedEl({
                                textEffect:
                                  selectedEl.textEffect === 'rainbowRipple' ? 'none' : 'rainbowRipple'
                              })
                            }
                            className={cn(
                              'flex flex-col items-center gap-1 rounded-[10px] border bg-panel-elevated p-2 cursor-pointer transition-colors',
                              selectedEl.textEffect === 'rainbowRipple'
                                ? 'border-violet-500 ring-1 ring-violet-500'
                                : 'border-subtle hover:border-accent/60'
                            )}
                          >
                            <span className="uecfi-text-rainbow-ripple text-[1.15rem] font-extrabold">
                              <span className="uecfi-rainbow-char" style={{ ['--char-i' as string]: 0 }}>A</span>
                              <span className="uecfi-rainbow-char" style={{ ['--char-i' as string]: 1 }}>g</span>
                            </span>
                            <span className="text-[0.68rem] text-text-secondary">R. Ripple</span>
                          </button>
                          <button
                            type="button"
                            disabled={
                              selectedEl.animation === 'smokeDissolve' ||
                              selectedEl.animation === 'maskRise' ||
                              selectedEl.animation === 'powerOn' ||
                              selectedEl.animation === 'squishy' ||
                              selectedEl.animation === 'ripple'
                            }
                            title={
                              selectedEl.animation === 'smokeDissolve' ||
                              selectedEl.animation === 'maskRise' ||
                              selectedEl.animation === 'powerOn' ||
                              selectedEl.animation === 'squishy' ||
                              selectedEl.animation === 'ripple'
                                ? 'Not compatible with per-character/split animations'
                                : undefined
                            }
                            onClick={() =>
                              updateSelectedEl({
                                textEffect:
                                  selectedEl.textEffect === 'prismSpin' ? 'none' : 'prismSpin'
                              })
                            }
                            className={cn(
                              'flex flex-col items-center gap-1 rounded-[10px] border bg-panel-elevated p-2 transition-colors',
                              selectedEl.animation === 'smokeDissolve' ||
                                selectedEl.animation === 'maskRise' ||
                                selectedEl.animation === 'powerOn' ||
                                selectedEl.animation === 'squishy' ||
                                selectedEl.animation === 'ripple'
                                ? 'cursor-not-allowed opacity-40 border-subtle'
                                : selectedEl.textEffect === 'prismSpin'
                                  ? 'cursor-pointer border-violet-500 ring-1 ring-violet-500'
                                  : 'cursor-pointer border-subtle hover:border-accent/60'
                            )}
                          >
                            <span className="uecfi-text-prism-spin text-[1.15rem] font-black">Ag</span>
                            <span className="text-[0.68rem] text-text-secondary">Prism</span>
                          </button>
                          <button
                            type="button"
                            disabled={
                              selectedEl.animation === 'smokeDissolve' ||
                              selectedEl.animation === 'maskRise' ||
                              selectedEl.animation === 'powerOn' ||
                              selectedEl.animation === 'squishy' ||
                              selectedEl.animation === 'ripple'
                            }
                            title={
                              selectedEl.animation === 'smokeDissolve' ||
                              selectedEl.animation === 'maskRise' ||
                              selectedEl.animation === 'powerOn' ||
                              selectedEl.animation === 'squishy' ||
                              selectedEl.animation === 'ripple'
                                ? 'Not compatible with per-character/split animations'
                                : undefined
                            }
                            onClick={() =>
                              updateSelectedEl({
                                textEffect:
                                  selectedEl.textEffect === 'shimmer' ? 'none' : 'shimmer'
                              })
                            }
                            className={cn(
                              'flex flex-col items-center gap-1 rounded-[10px] border bg-panel-elevated p-2 transition-colors',
                              selectedEl.animation === 'smokeDissolve' ||
                                selectedEl.animation === 'maskRise' ||
                                selectedEl.animation === 'powerOn' ||
                                selectedEl.animation === 'squishy' ||
                                selectedEl.animation === 'ripple'
                                ? 'cursor-not-allowed opacity-40 border-subtle'
                                : selectedEl.textEffect === 'shimmer'
                                  ? 'cursor-pointer border-violet-500 ring-1 ring-violet-500'
                                  : 'cursor-pointer border-subtle hover:border-accent/60'
                            )}
                          >
                            <span className="uecfi-text-shimmer px-1 text-[1.15rem] font-bold italic">
                              Ag
                              <span className="uecfi-shimmer-stars" aria-hidden="true" />
                            </span>
                            <span className="text-[0.68rem] text-text-secondary">Shimmer</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              updateSelectedEl({
                                textEffect:
                                  selectedEl.textEffect === 'override' ? 'none' : 'override'
                              })
                            }
                            className={cn(
                              'flex flex-col items-center gap-1 rounded-[10px] border bg-panel-elevated p-2 cursor-pointer transition-colors',
                              selectedEl.textEffect === 'override'
                                ? 'border-violet-500 ring-1 ring-violet-500'
                                : 'border-subtle hover:border-accent/60'
                            )}
                          >
                            <span
                              className="uecfi-text-override px-1 text-[1.1rem] font-black tracking-[0.04em]"
                              data-text="Ag"
                            >
                              Ag
                            </span>
                            <span className="text-[0.68rem] text-text-secondary">Override</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              updateSelectedEl({
                                textEffect:
                                  selectedEl.textEffect === 'voltage' ? 'none' : 'voltage'
                              })
                            }
                            className={cn(
                              'flex flex-col items-center gap-1 rounded-[10px] border bg-panel-elevated p-2 cursor-pointer transition-colors',
                              selectedEl.textEffect === 'voltage'
                                ? 'border-violet-500 ring-1 ring-violet-500'
                                : 'border-subtle hover:border-accent/60'
                            )}
                          >
                            <span className="uecfi-text-voltage px-1 text-[1.1rem] font-black tracking-[0.02em]">
                              <span
                                className="uecfi-voltage-char"
                                style={{ ['--i' as string]: 0, WebkitTextStrokeWidth: '1.2px' }}
                              >
                                A
                              </span>
                              <span
                                className="uecfi-voltage-char"
                                style={{ ['--i' as string]: 1, WebkitTextStrokeWidth: '1.2px' }}
                              >
                                g
                              </span>
                            </span>
                            <span className="text-[0.68rem] text-text-secondary">Voltage</span>
                          </button>
                          <button
                            type="button"
                            disabled={
                              selectedEl.animation === 'smokeDissolve' ||
                              selectedEl.animation === 'maskRise' ||
                              selectedEl.animation === 'powerOn' ||
                              selectedEl.animation === 'squishy' ||
                              selectedEl.animation === 'ripple'
                            }
                            title={
                              selectedEl.animation === 'smokeDissolve' ||
                              selectedEl.animation === 'maskRise' ||
                              selectedEl.animation === 'powerOn' ||
                              selectedEl.animation === 'squishy' ||
                              selectedEl.animation === 'ripple'
                                ? 'Not compatible with per-character/split animations'
                                : undefined
                            }
                            onClick={() =>
                              updateSelectedEl({
                                textEffect:
                                  selectedEl.textEffect === 'threeDGlow' ? 'none' : 'threeDGlow'
                              })
                            }
                            className={cn(
                              'flex flex-col items-center gap-1 rounded-[10px] border bg-panel-elevated p-2 transition-colors',
                              selectedEl.animation === 'smokeDissolve' ||
                                selectedEl.animation === 'maskRise' ||
                                selectedEl.animation === 'powerOn' ||
                                selectedEl.animation === 'squishy' ||
                                selectedEl.animation === 'ripple'
                                ? 'cursor-not-allowed opacity-40 border-subtle'
                                : selectedEl.textEffect === 'threeDGlow'
                                  ? 'cursor-pointer border-violet-500 ring-1 ring-violet-500'
                                  : 'cursor-pointer border-subtle hover:border-accent/60'
                            )}
                          >
                            <span
                              className="uecfi-text-3d-glow-layer px-1 text-[1.1rem] font-black text-[#0a0a0a]"
                              style={{ ['--glow-3d-blur' as string]: '8px' }}
                            >
                              Ag
                            </span>
                            <span className="text-[0.68rem] text-text-secondary">3D Glow</span>
                          </button>
                          <button
                            type="button"
                            disabled={
                              selectedEl.animation === 'smokeDissolve' ||
                              selectedEl.animation === 'maskRise' ||
                              selectedEl.animation === 'powerOn' ||
                              selectedEl.animation === 'strokeDraw' ||
                              selectedEl.animation === 'squishy' ||
                              selectedEl.animation === 'ripple'
                            }
                            title={
                              selectedEl.animation === 'smokeDissolve' ||
                              selectedEl.animation === 'maskRise' ||
                              selectedEl.animation === 'powerOn' ||
                              selectedEl.animation === 'strokeDraw' ||
                              selectedEl.animation === 'squishy' ||
                              selectedEl.animation === 'ripple'
                                ? 'Not compatible with per-character/stroke animations'
                                : undefined
                            }
                            onClick={() =>
                              updateSelectedEl({
                                textEffect:
                                  selectedEl.textEffect === 'trace' ? 'none' : 'trace'
                              })
                            }
                            className={cn(
                              'flex flex-col items-center gap-1 rounded-[10px] border bg-panel-elevated p-2 transition-colors',
                              selectedEl.animation === 'smokeDissolve' ||
                                selectedEl.animation === 'maskRise' ||
                                selectedEl.animation === 'powerOn' ||
                                selectedEl.animation === 'strokeDraw' ||
                                selectedEl.animation === 'squishy' ||
                                selectedEl.animation === 'ripple'
                                ? 'cursor-not-allowed opacity-40 border-subtle'
                                : selectedEl.textEffect === 'trace'
                                  ? 'cursor-pointer border-violet-500 ring-1 ring-violet-500'
                                  : 'cursor-pointer border-subtle hover:border-accent/60'
                            )}
                          >
                            <span
                              className="px-1 text-[1.1rem] font-black"
                              style={{
                                color: 'transparent',
                                WebkitTextStroke: '1px #38e8d6',
                                filter: 'drop-shadow(0 0 4px #38e8d6)'
                              }}
                            >
                              Ag
                            </span>
                            <span className="text-[0.68rem] text-text-secondary">Trace</span>
                          </button>
                          <button
                            type="button"
                            disabled={selectedEl.animation === 'strokeDraw'}
                            title={
                              selectedEl.animation === 'strokeDraw'
                                ? 'Not compatible with Stroke Draw animation'
                                : undefined
                            }
                            onClick={() =>
                              updateSelectedEl({
                                textEffect:
                                  selectedEl.textEffect === 'threeDExtrude'
                                    ? 'none'
                                    : 'threeDExtrude',
                                ...(selectedEl.textEffect !== 'threeDExtrude' &&
                                (!selectedEl.color || selectedEl.color === '#ffffff')
                                  ? { color: '#e91e63' }
                                  : {})
                              })
                            }
                            className={cn(
                              'flex flex-col items-center gap-1 rounded-[10px] border bg-panel-elevated p-2 transition-colors',
                              selectedEl.animation === 'strokeDraw'
                                ? 'cursor-not-allowed opacity-40 border-subtle'
                                : selectedEl.textEffect === 'threeDExtrude'
                                  ? 'cursor-pointer border-violet-500 ring-1 ring-violet-500'
                                  : 'cursor-pointer border-subtle hover:border-accent/60'
                            )}
                          >
                            <span className="uecfi-text-3d-extrude px-1 text-[1.15rem] font-black">
                              Ag
                            </span>
                            <span className="text-[0.68rem] text-text-secondary">Extrude</span>
                          </button>
                          <button
                            type="button"
                            disabled={selectedEl.animation === 'strokeDraw'}
                            title={
                              selectedEl.animation === 'strokeDraw'
                                ? 'Not compatible with Stroke Draw animation'
                                : undefined
                            }
                            onClick={() =>
                              updateSelectedEl({
                                textEffect:
                                  selectedEl.textEffect === 'popArt' ? 'none' : 'popArt',
                                ...(selectedEl.textEffect !== 'popArt' &&
                                (!selectedEl.color || selectedEl.color === '#ffffff')
                                  ? { color: '#ff1f8f' }
                                  : {})
                              })
                            }
                            className={cn(
                              'flex flex-col items-center gap-1 rounded-[10px] border bg-panel-elevated p-2 transition-colors',
                              selectedEl.animation === 'strokeDraw'
                                ? 'cursor-not-allowed opacity-40 border-subtle'
                                : selectedEl.textEffect === 'popArt'
                                  ? 'cursor-pointer border-violet-500 ring-1 ring-violet-500'
                                  : 'cursor-pointer border-subtle hover:border-accent/60'
                            )}
                          >
                            <span className="uecfi-text-pop-art px-1 text-[1.15rem] font-black">
                              Ag
                            </span>
                            <span className="text-[0.68rem] text-text-secondary">Pop Art</span>
                          </button>
                          <button
                            type="button"
                            disabled={selectedEl.animation === 'strokeDraw'}
                            title={
                              selectedEl.animation === 'strokeDraw'
                                ? 'Not compatible with Stroke Draw animation'
                                : undefined
                            }
                            onClick={() =>
                              updateSelectedEl({
                                textEffect:
                                  selectedEl.textEffect === 'retroStack' ? 'none' : 'retroStack',
                                ...(selectedEl.textEffect !== 'retroStack' &&
                                (!selectedEl.color || selectedEl.color === '#ffffff')
                                  ? { color: '#fcedd8' }
                                  : {})
                              })
                            }
                            className={cn(
                              'flex flex-col items-center gap-1 rounded-[10px] border bg-panel-elevated p-2 transition-colors',
                              selectedEl.animation === 'strokeDraw'
                                ? 'cursor-not-allowed opacity-40 border-subtle'
                                : selectedEl.textEffect === 'retroStack'
                                  ? 'cursor-pointer border-violet-500 ring-1 ring-violet-500'
                                  : 'cursor-pointer border-subtle hover:border-accent/60'
                            )}
                          >
                            <span className="uecfi-text-retro-stack px-1 text-[1.15rem] font-bold">
                              Ag
                            </span>
                            <span className="text-[0.68rem] text-text-secondary">Retro</span>
                          </button>
                          <button
                            type="button"
                            disabled={
                              selectedEl.animation === 'smokeDissolve' ||
                              selectedEl.animation === 'maskRise' ||
                              selectedEl.animation === 'powerOn' ||
                              selectedEl.animation === 'strokeDraw' ||
                              selectedEl.animation === 'squishy' ||
                              selectedEl.animation === 'ripple'
                            }
                            title={
                              selectedEl.animation === 'smokeDissolve' ||
                              selectedEl.animation === 'maskRise' ||
                              selectedEl.animation === 'powerOn' ||
                              selectedEl.animation === 'strokeDraw' ||
                              selectedEl.animation === 'squishy' ||
                              selectedEl.animation === 'ripple'
                                ? 'Not compatible with per-character/stroke animations'
                                : undefined
                            }
                            onClick={() =>
                              updateSelectedEl({
                                textEffect:
                                  selectedEl.textEffect === 'slideStripes' ? 'none' : 'slideStripes'
                              })
                            }
                            className={cn(
                              'flex flex-col items-center gap-1 rounded-[10px] border bg-panel-elevated p-2 transition-colors',
                              selectedEl.animation === 'smokeDissolve' ||
                                selectedEl.animation === 'maskRise' ||
                                selectedEl.animation === 'powerOn' ||
                                selectedEl.animation === 'strokeDraw' ||
                                selectedEl.animation === 'squishy' ||
                                selectedEl.animation === 'ripple'
                                ? 'cursor-not-allowed opacity-40 border-subtle'
                                : selectedEl.textEffect === 'slideStripes'
                                  ? 'cursor-pointer border-violet-500 ring-1 ring-violet-500'
                                  : 'cursor-pointer border-subtle hover:border-accent/60'
                            )}
                          >
                            <span className="uecfi-text-slide-stripes px-1 text-[1.15rem] font-black">
                              Ag
                            </span>
                            <span className="text-[0.68rem] text-text-secondary">Slide</span>
                          </button>
                          <button
                            type="button"
                            disabled={selectedEl.animation === 'strokeDraw'}
                            title={
                              selectedEl.animation === 'strokeDraw'
                                ? 'Not compatible with Stroke Draw animation'
                                : undefined
                            }
                            onClick={() =>
                              updateSelectedEl({
                                textEffect:
                                  selectedEl.textEffect === 'block3d' ? 'none' : 'block3d',
                                ...(selectedEl.textEffect !== 'block3d' &&
                                (!selectedEl.color || selectedEl.color === '#ffffff')
                                  ? { color: '#ece8da' }
                                  : {})
                              })
                            }
                            className={cn(
                              'flex flex-col items-center gap-1 rounded-[10px] border bg-panel-elevated p-2 transition-colors',
                              selectedEl.animation === 'strokeDraw'
                                ? 'cursor-not-allowed opacity-40 border-subtle'
                                : selectedEl.textEffect === 'block3d'
                                  ? 'cursor-pointer border-violet-500 ring-1 ring-violet-500'
                                  : 'cursor-pointer border-subtle hover:border-accent/60'
                            )}
                          >
                            <span className="uecfi-text-block-3d px-1 text-[1.15rem] font-bold">
                              Ag
                            </span>
                            <span className="text-[0.68rem] text-text-secondary">3D Block</span>
                          </button>
                          <button
                            type="button"
                            disabled={selectedEl.animation === 'strokeDraw'}
                            title={
                              selectedEl.animation === 'strokeDraw'
                                ? 'Not compatible with Stroke Draw animation'
                                : undefined
                            }
                            onClick={() =>
                              updateSelectedEl({
                                textEffect:
                                  selectedEl.textEffect === 'amazingPop' ? 'none' : 'amazingPop',
                                ...(selectedEl.textEffect !== 'amazingPop' &&
                                (!selectedEl.color || selectedEl.color === '#ffffff')
                                  ? { color: '#00ffff' }
                                  : {})
                              })
                            }
                            className={cn(
                              'flex flex-col items-center gap-1 rounded-[10px] border bg-panel-elevated p-2 transition-colors',
                              selectedEl.animation === 'strokeDraw'
                                ? 'cursor-not-allowed opacity-40 border-subtle'
                                : selectedEl.textEffect === 'amazingPop'
                                  ? 'cursor-pointer border-violet-500 ring-1 ring-violet-500'
                                  : 'cursor-pointer border-subtle hover:border-accent/60'
                            )}
                          >
                            <span
                              className="uecfi-text-amazing-pop px-1 text-[1.15rem] font-semibold"
                              style={{ ['--amazing-accent' as string]: '#00ffff' }}
                            >
                              Ag
                            </span>
                            <span className="text-[0.68rem] text-text-secondary">Color Pop</span>
                          </button>
                        </div>

                        {selectedEl.textEffect === 'shimmer' && (
                          <>
                            <label className={FIELD_LABEL_CLS}>
                              <span>
                                Particle Density ({Math.round((selectedEl.shimmerDensity ?? 1) * 100)}%)
                              </span>
                              <input
                                type="range"
                                min={0}
                                max={3}
                                step={0.2}
                                value={selectedEl.shimmerDensity ?? 1}
                                onChange={(e) =>
                                  updateSelectedEl({ shimmerDensity: Number(e.target.value) })
                                }
                                className="accent-violet-500"
                              />
                            </label>
                            <label className={FIELD_LABEL_CLS}>
                              <span>
                                Particle Glow ({Math.round((selectedEl.shimmerGlow ?? 1) * 100)}%)
                              </span>
                              <input
                                type="range"
                                min={0}
                                max={2}
                                step={0.1}
                                value={selectedEl.shimmerGlow ?? 1}
                                onChange={(e) =>
                                  updateSelectedEl({ shimmerGlow: Number(e.target.value) })
                                }
                                className="accent-violet-500"
                              />
                            </label>
                            <label className={FIELD_LABEL_CLS}>
                              <span>
                                Particle Size ({Math.round((selectedEl.shimmerParticleSize ?? 1) * 100)}%)
                              </span>
                              <input
                                type="range"
                                min={0.5}
                                max={3}
                                step={0.1}
                                value={selectedEl.shimmerParticleSize ?? 1}
                                onChange={(e) =>
                                  updateSelectedEl({ shimmerParticleSize: Number(e.target.value) })
                                }
                                className="accent-violet-500"
                              />
                            </label>
                          </>
                        )}

                        {Boolean(selectedEl.outlineWidth && selectedEl.outlineWidth > 0) && (
                          <label className={FIELD_LABEL_CLS}>
                            <span>Text Outline ({selectedEl.outlineWidth ?? 0}px)</span>
                            <div className="flex items-center gap-2">
                              <input
                                type="range"
                                min={0}
                                max={12}
                                step={1}
                                value={selectedEl.outlineWidth ?? 0}
                                onChange={(e) =>
                                  updateSelectedEl({ outlineWidth: Number(e.target.value) })
                                }
                                className="flex-1"
                              />
                              <input
                                type="color"
                                title="Outline Color"
                                value={selectedEl.outlineColor ?? '#000000'}
                                onChange={(e) =>
                                  updateSelectedEl({ outlineColor: e.target.value })
                                }
                                className="h-[22px] w-[26px] cursor-pointer rounded border border-subtle bg-transparent p-0"
                              />
                            </div>
                          </label>
                        )}

                        {Boolean(selectedEl.glowBlur && selectedEl.glowBlur > 0) && (
                          <label className={FIELD_LABEL_CLS}>
                            <span>Text Glow ({selectedEl.glowBlur ?? 0}px)</span>
                            <div className="flex items-center gap-2">
                              <input
                                type="range"
                                min={0}
                                max={60}
                                step={1}
                                value={selectedEl.glowBlur ?? 0}
                                onChange={(e) =>
                                  updateSelectedEl({ glowBlur: Number(e.target.value) })
                                }
                                className="flex-1"
                              />
                              <input
                                type="color"
                                title="Glow Color"
                                value={selectedEl.glowColor ?? '#38bdf8'}
                                onChange={(e) =>
                                  updateSelectedEl({ glowColor: e.target.value })
                                }
                                className="h-[22px] w-[26px] cursor-pointer rounded border border-subtle bg-transparent p-0"
                              />
                            </div>
                          </label>
                        )}

                        {Boolean(selectedEl.textShadowEnabled) && (() => {
                          const shadowDir = selectedEl.textShadowDirection ?? 45;
                          const shadowOffset = selectedEl.textShadowOffset ?? 25;
                          const shadowBlur = selectedEl.textShadowBlur ?? 25;
                          const shadowTransparency = Math.round(
                            (1 - (selectedEl.textShadowOpacity ?? 0.55)) * 100
                          );
                          const renderStepperRow = (
                            label: string,
                            value: number,
                            min: number,
                            max: number,
                            onChange: (next: number) => void
                          ) => (
                            <div className="flex flex-col gap-1.5">
                              <span className="text-[0.76rem] font-medium text-text-primary">
                                {label}
                              </span>
                              <div className="flex items-center gap-2.5">
                                <input
                                  type="range"
                                  min={min}
                                  max={max}
                                  step={1}
                                  value={value}
                                  onChange={(e) => onChange(Number(e.target.value))}
                                  className="flex-1 accent-violet-500"
                                />
                                <div className="inline-flex h-8 items-center rounded-lg border border-subtle bg-panel px-1.5">
                                  <button
                                    type="button"
                                    onClick={() => onChange(Math.max(min, value - 1))}
                                    className="flex h-6 w-5 cursor-pointer items-center justify-center border-0 bg-transparent text-[0.9rem] text-text-secondary hover:text-text-primary"
                                  >
                                    −
                                  </button>
                                  <span className="w-8 text-center text-[0.76rem] font-semibold tabular-nums text-text-primary">
                                    {value}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => onChange(Math.min(max, value + 1))}
                                    className="flex h-6 w-5 cursor-pointer items-center justify-center border-0 bg-transparent text-[0.9rem] text-text-secondary hover:text-text-primary"
                                  >
                                    +
                                  </button>
                                </div>
                              </div>
                            </div>
                          );

                          return (
                            <div className="flex flex-col gap-3 border-t border-subtle pt-3">
                              {renderStepperRow('Direction', shadowDir, -180, 180, (next) =>
                                updateSelectedEl({ textShadowDirection: next })
                              )}
                              {renderStepperRow('Offset', shadowOffset, 0, 100, (next) =>
                                updateSelectedEl({ textShadowOffset: next })
                              )}
                              {renderStepperRow('Blur', shadowBlur, 0, 100, (next) =>
                                updateSelectedEl({ textShadowBlur: next })
                              )}
                              {renderStepperRow(
                                'Transparency',
                                shadowTransparency,
                                0,
                                100,
                                (next) =>
                                  updateSelectedEl({
                                    textShadowOpacity: Number((1 - next / 100).toFixed(2))
                                  })
                              )}
                              <div className="flex items-center justify-between pt-0.5">
                                <span className="text-[0.78rem] font-medium text-text-primary">
                                  Color
                                </span>
                                <input
                                  type="color"
                                  title="Drop Shadow Color"
                                  value={selectedEl.textShadowColor ?? '#000000'}
                                  onChange={(e) =>
                                    updateSelectedEl({
                                      textShadowEnabled: true,
                                      textShadowColor: e.target.value
                                    })
                                  }
                                  className="h-7 w-7 cursor-pointer overflow-hidden rounded-full border border-subtle bg-transparent p-0"
                                />
                              </div>
                            </div>
                          );
                        })()}
                      </>
                    )}
                  </div>
  );
};
