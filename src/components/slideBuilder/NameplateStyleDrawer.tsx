import React from "react";
import { Play } from "lucide-react";
import type { CanvasElement, NameplateStyle, WidgetIconType } from "../../../shared/types";
import { FONT_CATALOG } from "../../fonts";
import { cn } from "../../utils/cn";
import {
  NAMEPLATE_PRESETS,
  SpeakerNameplate,
  WIDGET_ICON_OPTIONS,
  getNameplateCapabilities
} from "../ParticipantOverlay";
import { SECTION_TITLE_CLS } from "./slideBuilderUtils";

interface NameplateStyleDrawerProps {
  elements: CanvasElement[];
  nameplateStyle: NameplateStyle;
  setNameplateStyle: (style: NameplateStyle) => void;
  updateActiveElements: (updater: (prev: CanvasElement[]) => CanvasElement[]) => void;
}

export const NameplateStyleDrawer: React.FC<NameplateStyleDrawerProps> = ({
  elements,
  nameplateStyle,
  setNameplateStyle,
  updateActiveElements
}) => {

                  const widgetEl = elements.find((el) => el.kind === 'participantWidget');
                  const preset = NAMEPLATE_PRESETS[nameplateStyle] ?? NAMEPLATE_PRESETS.classic;
                  const applyStylePreset = (nextStyle: NameplateStyle) => {
                    const p = NAMEPLATE_PRESETS[nextStyle] ?? NAMEPLATE_PRESETS.classic;
                    setNameplateStyle(nextStyle);
                    updateActiveElements((prev) =>
                      prev.map((el) =>
                        el.kind === 'participantWidget'
                          ? {
                              ...el,
                              fontFamily: undefined,
                              widgetTitleFontFamily: undefined,
                              widgetNameFontFamily: undefined,
                              widgetCentroFontFamily: undefined,
                              widgetBgColor: undefined,
                              widgetTitleBgColor: undefined,
                              widgetNameBgColor: undefined,
                              widgetCentroBgColor: undefined,
                              widgetBorderColor: undefined,
                              widgetIcon: undefined,
                              width: p.defaultWidth,
                              height: p.defaultHeight,
                              widgetTitleColor: p.titleColor,
                              widgetTitleSize: p.titleSize,
                              widgetNameColor: p.nameColor,
                              widgetNameSize: p.nameSize,
                              widgetCentroColor: p.centroColor,
                              widgetCentroSize: p.centroSize,
                              widgetAccentColor: p.accentColor
                            }
                          : el
                      )
                    );
                  };
                  const updateWidget = (patch: Partial<CanvasElement>) => {
                    updateActiveElements((prev) =>
                      prev.map((el) => (el.kind === 'participantWidget' ? { ...el, ...patch } : el))
                    );
                  };

                  return (
                    <div className="flex flex-col gap-3">
                      <span className={SECTION_TITLE_CLS}>Lower Third Style</span>
                      <div className="flex flex-col gap-2">
                        {(
                          [
                            {
                              id: 'classic',
                              label: 'Classic',
                              desc: 'Clean slate overlay with sky-blue accent bar'
                            },
                            {
                              id: 'sanctuaryGlass',
                              label: 'Sanctuary Glass',
                              desc: 'Frosted glass card with gold accent bar & slide-in'
                            },
                            {
                              id: 'ribbons',
                              label: 'Ribbons',
                              desc: 'Layered amber, slate & light ribbons with staggered entrance'
                            },
                            {
                              id: 'bluePill',
                              label: 'Blue Pill',
                              desc: 'Floating blue pill badge over a crisp white card'
                            },
                            {
                              id: 'minimalist',
                              label: 'Minimalist',
                              desc: 'Sleek gradient fade with animated sky-blue divider line'
                            },
                            {
                              id: 'splitMask',
                              label: 'Split Mask',
                              desc: 'Glowing vertical spine with masked slide-in text rows'
                            },
                            {
                              id: 'youthRevival',
                              label: 'Youth Revival',
                              desc: 'Skewed pink-to-violet stripe & bold white banner'
                            },
                            {
                              id: 'triLayerDeck',
                              label: 'Tri-Layer Deck',
                              desc: 'Sky-blue tab, dark slate name card & layered subtitle bar'
                            },
                            {
                              id: 'kineticBlocks',
                              label: 'Kinetic Blocks',
                              desc: 'Lime role chip, warm ivory name slab & dark stone subtitle'
                            },
                            {
                              id: 'goldFoilFrame',
                              label: 'Gold Foil Frame',
                              desc: 'Cinematic dark espresso frame with gold corner brackets'
                            },
                            {
                              id: 'sanctuaryGoldNavy',
                              label: 'Sanctuary Gold & Navy',
                              desc: 'Deep navy & gold gradient bar with Cinzel serif name'
                            },
                            {
                              id: 'staggeredFrosted',
                              label: 'Staggered Frosted Tiers',
                              desc: 'Amber pill, frosted slate name card & warm gold role tier'
                            },
                            {
                              id: 'liturgicalTriBlock',
                              label: 'Liturgical Tri-Block',
                              desc: 'Warm cream tab, dark navy name block & cascading wipe'
                            },
                            {
                              id: 'baselineMask',
                              label: 'Baseline Mask Reveal',
                              desc: 'Warm parchment card with Cormorant Garamond serif & baseline mask'
                            },
                            {
                              id: 'luminousMulti',
                              label: 'Luminous Multi-Directional',
                              desc: 'Dark obsidian card with gold top border & multi-axis entrance'
                            },
                            {
                              id: 'minimalistLineDot',
                              label: 'Minimalist Line & Dot',
                              desc: 'Clean transparent typography with white line & gold dot'
                            },
                            {
                              id: 'splitPlateTrio',
                              label: 'Split-Plate Trio',
                              desc: 'Amber title badge, crimson Cinzel plate & cream italic sub-tag'
                            },
                            {
                              id: 'modernKineticPills',
                              label: 'Modern Kinetic Pills',
                              desc: 'Cobalt gradient title pill, crisp white name pill & dark slate sub-pill'
                            },
                            {
                              id: 'dynamicConferenceSlash',
                              label: 'Dynamic Conference Slash',
                              desc: 'Skewed indigo-purple tag, dark obsidian block & violet left slash'
                            },
                            {
                              id: 'sereneDawnHorizon',
                              label: 'Serene Dawn Horizon',
                              desc: 'Dark slate card with warm peach title & dawn gradient horizon bar'
                            },
                            {
                              id: 'modernSanctuaryGoldNavy',
                              label: 'Modern Sanctuary Gold & Navy',
                              desc: 'Montserrat navy gradient card with gold accent bar & clip-path wipe'
                            },
                            {
                              id: 'minimalistGlassmorphism',
                              label: 'Minimalist Glassmorphism',
                              desc: 'Frosted translucent card with pill title badge & light sweep reflection'
                            },
                            {
                              id: 'contemporaryWorshipGradient',
                              label: 'Contemporary Worship Gradient',
                              desc: 'Indigo-violet gradient card with overlapping pink-purple pill tag'
                            },
                            {
                              id: 'boldBroadcastRibbon',
                              label: 'Bold Broadcast Ribbon',
                              desc: 'High-contrast slate & amber angled broadcast ribbons'
                            },
                            {
                              id: 'sacredLightReveal',
                              label: 'Sacred Light Reveal',
                              desc: 'Soft dark aura fade with glowing warm gold light beam divider'
                            },
                            {
                              id: 'architecturalSplitBar',
                              label: 'Architectural Split Bar',
                              desc: 'Glowing sky-blue vertical pillar with stacked two-tier slate cards'
                            },
                            {
                              id: 'stainedAccent',
                              label: 'Stained Accent',
                              desc: 'Royal blue gradient card with gold border, crimson-gold bar & Cinzel serif'
                            },
                            {
                              id: 'modernSanctuary',
                              label: 'Modern Sanctuary',
                              desc: 'Detached glowing gold bar with frosted slate card & inline title-name'
                            },
                            {
                              id: 'classicCathedral',
                              label: 'Classic Cathedral',
                              desc: 'Gold diamond crest bar with navy panel, Cormorant Garamond & Cinzel'
                            },
                            {
                              id: 'youthContemporary',
                              label: 'Youth & Contemporary',
                              desc: 'Skewed rose-amber slash on dark slate with overlapping coral role pill'
                            },
                            {
                              id: 'sundayBroadcastPro',
                              label: 'Sunday Broadcast Pro',
                              desc: 'Amber badge + crisp white name tier with dark navy drop-down role bar'
                            },
                            {
                              id: 'conferenceKeynote',
                              label: 'Conference Keynote',
                              desc: 'Angled obsidian plate with burnt orange left bar & Montserrat uppercase'
                            },
                            {
                              id: 'classicSanctuaryGold',
                              label: 'Classic Sanctuary Gold',
                              desc: 'Warm cream-gold card with cross emblem, sheen & Cormorant Garamond'
                            },
                            {
                              id: 'worshipDarkAmber',
                              label: 'Worship Dark & Amber',
                              desc: 'Warm dark espresso card with glowing amber edge & pill title badge'
                            },
                            {
                              id: 'scriptureEditorialSerif',
                              label: 'Scripture & Editorial Serif',
                              desc: 'Dark frosted card with gold top/bottom rules & Cormorant Garamond'
                            },
                            {
                              id: 'royalNavyBrass',
                              label: 'Royal Navy & Brass',
                              desc: 'Deep royal navy card with brass corner brackets & Cinzel serif'
                            },
                            {
                              id: 'morningGraceLight',
                              label: 'Morning Grace Light',
                              desc: 'Warm alabaster card with sage-green leaf bar & soft float animation'
                            },
                            {
                              id: 'broadcastConferenceClean',
                              label: 'Broadcast Conference Clean',
                              desc: 'Sky-blue title block + crisp white name tier with dark navy ribbon'
                            },
                            {
                              id: 'contemporaryYouthMinistry',
                              label: 'Contemporary Youth Ministry',
                              desc: 'Dark charcoal card with skewed rose-violet slash & gradient title'
                            },
                            {
                              id: 'cathedralStoneCopper',
                              label: 'Cathedral Stone & Copper',
                              desc: 'Warm stone-brown card with copper pillar & Cormorant Garamond'
                            },
                            {
                              id: 'centeredBenedictionBanner',
                              label: 'Centered Benediction Banner',
                              desc: 'Centered navy-radial card with gold wing lines & Cinzel serif'
                            },
                            {
                              id: 'cathedralGoldNavy',
                              label: 'Cathedral Gold & Navy',
                              desc: 'Deep navy card with gold bar, Cinzel title, Cormorant name & gold divider'
                            },
                            {
                              id: 'contemporaryWorship',
                              label: 'Contemporary Worship',
                              desc: 'Burnt orange title block + dark zinc name plate & peach role bar'
                            },
                            {
                              id: 'morningLight',
                              label: 'Morning Light',
                              desc: 'Glowing white-gold vertical beam with fading slate aura & Playfair serif'
                            },
                            {
                              id: 'broadcastConference',
                              label: 'Broadcast Conference',
                              desc: 'Royal blue tab, crisp white card & vertical blue accent bar'
                            },
                            {
                              id: 'classicHymnHeritage',
                              label: 'Classic Hymn & Heritage',
                              desc: 'Crimson card with amber bar, Cinzel name & warm cream role ribbon'
                            },
                            {
                              id: 'ultraCleanMinimalist',
                              label: 'Ultra-Clean Minimalist',
                              desc: 'Transparent typography with gold-to-white horizontal divider line'
                            },
                            {
                              id: 'sundayMorningWarmth',
                              label: 'Sunday Morning Warmth',
                              desc: 'Warm cream rounded card with burnt orange overlapping pill tag'
                            },
                            {
                              id: 'sermonSeriesBroadcast',
                              label: 'Sermon Series Broadcast',
                              desc: 'Crimson title block, dark navy name plate & light slate designation bar'
                            },
                            {
                              id: 'graceLightRibbon',
                              label: 'Grace & Light Ribbon',
                              desc: 'Transparent large typography with amber badge & gold horizontal rule'
                            },
                            {
                              id: 'youthRevivalDynamic',
                              label: 'Youth & Revival Dynamic',
                              desc: 'Glowing cyan skewed slash + dark obsidian panel with amber edge'
                            },
                            {
                              id: 'acousticDevotionalSubtle',
                              label: 'Acoustic / Devotional Subtle',
                              desc: 'Fading dark zinc aura with breathing stone spine & Inter typography'
                            },
                            {
                              id: 'apostolicKeynote',
                              label: 'Apostolic / Conference Keynote',
                              desc: 'Centered dark navy banner with gold top/bottom borders & wing lines'
                            },
                            {
                              id: 'kineticTypographyCurtain',
                              label: 'Kinetic Typography Curtain',
                              desc: 'Split curtain reveal from center gold spine over dark frosted card'
                            },
                            {
                              id: 'classicCathedralSerif',
                              label: 'Classic Cathedral Serif',
                              desc: 'Royal navy card with gold bar, horizontal rule & Playfair serif'
                            }
                          ] as const
                        ).map((opt) => {
                          const isActive = nameplateStyle === opt.id;
                          return (
                            <div key={opt.id} className="flex flex-col gap-1.5">
                              <button
                                type="button"
                                onClick={() => applyStylePreset(opt.id)}
                                className={cn(
                                  'flex flex-col gap-2 rounded-xl border p-2.5 text-left transition-colors',
                                  isActive
                                    ? 'border-violet-400 bg-violet-500/15'
                                    : 'border-subtle bg-panel-elevated hover:border-accent/50 hover:bg-hover'
                                )}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-[0.8rem] font-bold text-text-primary">
                                    {opt.label}
                                  </span>
                                  {isActive && (
                                    <span className="rounded bg-violet-500/20 px-1.5 py-0.5 text-[0.65rem] font-bold text-violet-700 dark:bg-violet-500/25 dark:text-violet-200">
                                      Active
                                    </span>
                                  )}
                                </div>
                                <div className="flex items-center justify-start overflow-hidden rounded-lg bg-slate-950/70 p-2">
                                  <SpeakerNameplate
                                    participant={{
                                      title: 'Hermano',
                                      name: 'Juan Dela Cruz',
                                      centroOrPosition: 'President • Bunduc Ning Bie'
                                    }}
                                    style={opt.id}
                                    scale={0.42}
                                    fullBox
                                    animKey={`drawer-preview-${opt.id}`}
                                    disableAnimation
                                  />
                                </div>
                                <span className="text-[0.7rem] text-text-muted">{opt.desc}</span>
                              </button>

                              {isActive && widgetEl && (() => {
                                const caps = getNameplateCapabilities(opt.id);
                                const renderResetBtn = (onReset: () => void, customized: boolean) => (
                                  <button
                                    type="button"
                                    disabled={!customized}
                                    onClick={onReset}
                                    title="Reset to style default"
                                    className={cn(
                                      'border-0 bg-transparent px-1 py-0 text-[0.65rem] font-semibold transition-opacity',
                                      customized
                                        ? 'cursor-pointer text-violet-700 hover:text-violet-900 dark:text-violet-300 dark:hover:text-violet-100'
                                        : 'cursor-default text-text-muted opacity-35'
                                    )}
                                  >
                                    Reset
                                  </button>
                                );
                                const renderColorRow = (
                                  label: string,
                                  ariaLabel: string,
                                  val: string,
                                  customized: boolean,
                                  onChange: (next: string) => void,
                                  onReset: () => void
                                ) => (
                                  <div className="flex items-center justify-between gap-2 text-[0.72rem] text-text-secondary">
                                    <span className="truncate">{label}</span>
                                    <div className="flex items-center gap-1.5">
                                      {renderResetBtn(onReset, customized)}
                                      <input
                                        type="color"
                                        aria-label={ariaLabel}
                                        value={val}
                                        onChange={(e) => onChange(e.target.value)}
                                        className="h-5 w-6 cursor-pointer rounded border border-subtle bg-transparent p-0"
                                      />
                                    </div>
                                  </div>
                                );
                                const renderFontRow = (
                                  label: string,
                                  ariaLabel: string,
                                  val: string | undefined,
                                  onChange: (next: string | undefined) => void
                                ) => (
                                  <div className="flex flex-col gap-1">
                                    <div className="flex items-center justify-between">
                                      <span className="text-[0.72rem] text-text-secondary">{label}</span>
                                      {renderResetBtn(() => onChange(undefined), Boolean(val))}
                                    </div>
                                    <select
                                      aria-label={ariaLabel}
                                      value={val ?? ''}
                                      onChange={(e) => onChange(e.target.value || undefined)}
                                      className="rounded-lg border border-subtle bg-panel-elevated px-2 py-1 text-[0.73rem] text-text-primary outline-none"
                                    >
                                      <option value="">Style Default</option>
                                      {FONT_CATALOG.map((f) => (
                                        <option key={f.value} value={f.value}>
                                          {f.label}
                                        </option>
                                      ))}
                                    </select>
                                  </div>
                                );

                                return (
                                  <div className="flex flex-col gap-2.5 rounded-xl border border-violet-400/35 bg-panel-elevated/95 p-3 shadow-lg">
                                    <div className="flex items-center justify-between border-b border-subtle pb-1.5">
                                      <span className={SECTION_TITLE_CLS}>Customize {opt.label}</span>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          updateWidget({
                                            fontFamily: undefined,
                                            widgetTitleFontFamily: undefined,
                                            widgetNameFontFamily: undefined,
                                            widgetCentroFontFamily: undefined,
                                            widgetBgColor: undefined,
                                            widgetTitleBgColor: undefined,
                                            widgetNameBgColor: undefined,
                                            widgetCentroBgColor: undefined,
                                            widgetBorderColor: undefined,
                                            widgetIcon: undefined,
                                            widgetAnimDuration: undefined,
                                            widgetStayDuration: undefined,
                                            widgetAnimLoop: undefined,
                                            widgetStayVisible: undefined,
                                            widgetTitleColor: preset.titleColor,
                                            widgetNameColor: preset.nameColor,
                                            widgetCentroColor: preset.centroColor,
                                            widgetAccentColor: preset.accentColor
                                          })
                                        }
                                        className="border-0 bg-transparent p-0 text-[0.68rem] font-semibold text-violet-700 hover:text-violet-900 dark:text-violet-300 dark:hover:text-violet-100"
                                      >
                                        Reset All
                                      </button>
                                    </div>

                                    {(caps.hasBg || caps.hasBorder || caps.hasAccent || caps.defaultIcon) && (
                                      <div className="flex flex-col gap-1.5">
                                        <span className="text-[0.66rem] font-bold uppercase tracking-wider text-text-muted">
                                          Widget & Frame
                                        </span>
                                        {caps.hasBg &&
                                          renderColorRow(
                                            'Background',
                                            'Widget background color',
                                            widgetEl.widgetBgColor ?? caps.bgDefault,
                                            Boolean(widgetEl.widgetBgColor),
                                            (c) => updateWidget({ widgetBgColor: c }),
                                            () => updateWidget({ widgetBgColor: undefined })
                                          )}
                                        {caps.hasBorder &&
                                          renderColorRow(
                                            'Border Color',
                                            'Widget border color',
                                            widgetEl.widgetBorderColor ?? caps.borderColorDefault ?? preset.accentColor,
                                            Boolean(widgetEl.widgetBorderColor),
                                            (c) => updateWidget({ widgetBorderColor: c }),
                                            () => updateWidget({ widgetBorderColor: undefined })
                                          )}
                                        {caps.hasAccent &&
                                          renderColorRow(
                                            'Line / Accent Color',
                                            'Accent bar color',
                                            widgetEl.widgetAccentColor ?? preset.accentColor,
                                            Boolean(
                                              widgetEl.widgetAccentColor &&
                                                widgetEl.widgetAccentColor !== preset.accentColor
                                            ),
                                            (c) => updateWidget({ widgetAccentColor: c }),
                                            () => updateWidget({ widgetAccentColor: preset.accentColor })
                                          )}
                                        {caps.defaultIcon && (
                                          <div className="flex flex-col gap-1">
                                            <div className="flex items-center justify-between">
                                              <span className="text-[0.72rem] text-text-secondary">Icon</span>
                                              {renderResetBtn(
                                                () => updateWidget({ widgetIcon: undefined }),
                                                Boolean(widgetEl.widgetIcon && widgetEl.widgetIcon !== caps.defaultIcon)
                                              )}
                                            </div>
                                            <select
                                              aria-label="Widget icon"
                                              value={widgetEl.widgetIcon ?? caps.defaultIcon}
                                              onChange={(e) =>
                                                updateWidget({ widgetIcon: e.target.value as WidgetIconType })
                                              }
                                              className="rounded-lg border border-subtle bg-panel-elevated px-2 py-1 text-[0.73rem] text-text-primary outline-none"
                                            >
                                              {WIDGET_ICON_OPTIONS.map((ic) => (
                                                <option key={ic.id} value={ic.id}>
                                                  {ic.label}
                                                </option>
                                              ))}
                                            </select>
                                          </div>
                                        )}
                                      </div>
                                    )}

                                    <div className="flex flex-col gap-1.5 border-t border-subtle/60 pt-2">
                                      <span className="text-[0.66rem] font-bold uppercase tracking-wider text-text-muted">
                                        Title
                                      </span>
                                      {renderFontRow(
                                        'Title Font',
                                        'Title font style',
                                        widgetEl.widgetTitleFontFamily,
                                        (ff) => updateWidget({ widgetTitleFontFamily: ff })
                                      )}
                                      {renderColorRow(
                                        'Title Color',
                                        'Title color',
                                        widgetEl.widgetTitleColor ?? preset.titleColor,
                                        Boolean(
                                          widgetEl.widgetTitleColor &&
                                            widgetEl.widgetTitleColor !== preset.titleColor
                                        ),
                                        (c) => updateWidget({ widgetTitleColor: c }),
                                        () => updateWidget({ widgetTitleColor: preset.titleColor })
                                      )}
                                      {caps.hasTitleBg &&
                                        renderColorRow(
                                          'Title Background',
                                          'Title background color',
                                          widgetEl.widgetTitleBgColor ?? caps.titleBgDefault ?? preset.accentColor,
                                          Boolean(widgetEl.widgetTitleBgColor),
                                          (c) => updateWidget({ widgetTitleBgColor: c }),
                                          () => updateWidget({ widgetTitleBgColor: undefined })
                                        )}
                                    </div>

                                    <div className="flex flex-col gap-1.5 border-t border-subtle/60 pt-2">
                                      <span className="text-[0.66rem] font-bold uppercase tracking-wider text-text-muted">
                                        Name
                                      </span>
                                      {renderFontRow(
                                        'Name Font',
                                        'Name font style',
                                        widgetEl.widgetNameFontFamily,
                                        (ff) => updateWidget({ widgetNameFontFamily: ff })
                                      )}
                                      {renderColorRow(
                                        'Name Color',
                                        'Name color',
                                        widgetEl.widgetNameColor ?? preset.nameColor,
                                        Boolean(
                                          widgetEl.widgetNameColor &&
                                            widgetEl.widgetNameColor !== preset.nameColor
                                        ),
                                        (c) => updateWidget({ widgetNameColor: c }),
                                        () => updateWidget({ widgetNameColor: preset.nameColor })
                                      )}
                                    </div>

                                    <div className="flex flex-col gap-1.5 border-t border-subtle/60 pt-2">
                                      <span className="text-[0.66rem] font-bold uppercase tracking-wider text-text-muted">
                                        Subtitle / Designation
                                      </span>
                                      {renderFontRow(
                                        'Subtitle Font',
                                        'Subtitle font style',
                                        widgetEl.widgetCentroFontFamily,
                                        (ff) => updateWidget({ widgetCentroFontFamily: ff })
                                      )}
                                      {renderColorRow(
                                        'Subtitle Color',
                                        'Subtitle color',
                                        widgetEl.widgetCentroColor ?? preset.centroColor,
                                        Boolean(
                                          widgetEl.widgetCentroColor &&
                                            widgetEl.widgetCentroColor !== preset.centroColor
                                        ),
                                        (c) => updateWidget({ widgetCentroColor: c }),
                                        () => updateWidget({ widgetCentroColor: preset.centroColor })
                                      )}
                                      {caps.hasCentroBg &&
                                        renderColorRow(
                                          'Subtitle Background',
                                          'Subtitle background color',
                                          widgetEl.widgetCentroBgColor ?? caps.centroBgDefault ?? '#0f172a',
                                          Boolean(widgetEl.widgetCentroBgColor),
                                          (c) => updateWidget({ widgetCentroBgColor: c }),
                                          () => updateWidget({ widgetCentroBgColor: undefined })
                                        )}
                                    </div>

                                    <div className="flex flex-col gap-2 border-t border-subtle/60 pt-2">
                                      <span className="text-[0.66rem] font-bold uppercase tracking-wider text-text-muted">
                                        Animation & Timing
                                      </span>

                                      <div className="flex flex-col gap-1">
                                        <div className="flex items-center justify-between text-[0.72rem] text-text-secondary">
                                          <span>
                                            Animation Duration ({(widgetEl.widgetAnimDuration ?? 1.2).toFixed(1)}s)
                                          </span>
                                          {renderResetBtn(
                                            () => updateWidget({ widgetAnimDuration: undefined }),
                                            widgetEl.widgetAnimDuration !== undefined
                                          )}
                                        </div>
                                        <input
                                          type="range"
                                          aria-label="Animation duration"
                                          min={0.3}
                                          max={4}
                                          step={0.1}
                                          value={widgetEl.widgetAnimDuration ?? 1.2}
                                          onChange={(e) =>
                                            updateWidget({ widgetAnimDuration: Number(e.target.value) })
                                          }
                                          className="w-full accent-violet-400"
                                        />
                                      </div>

                                      <div className="flex flex-col gap-1">
                                        <div className="flex items-center justify-between text-[0.72rem] text-text-secondary">
                                          <span className={widgetEl.widgetStayVisible ? 'opacity-45' : undefined}>
                                            Stay Duration ({(widgetEl.widgetStayDuration ?? 5.6).toFixed(1)}s)
                                          </span>
                                          {renderResetBtn(
                                            () => updateWidget({ widgetStayDuration: undefined }),
                                            widgetEl.widgetStayDuration !== undefined
                                          )}
                                        </div>
                                        <input
                                          type="range"
                                          aria-label="Stay duration"
                                          min={0.5}
                                          max={30}
                                          step={0.5}
                                          disabled={Boolean(widgetEl.widgetStayVisible)}
                                          value={widgetEl.widgetStayDuration ?? 5.6}
                                          onChange={(e) =>
                                            updateWidget({ widgetStayDuration: Number(e.target.value) })
                                          }
                                          className="w-full accent-violet-400 disabled:opacity-40"
                                        />
                                      </div>

                                      <div className="flex items-center justify-between gap-2 text-[0.72rem] text-text-secondary">
                                        <label
                                          className={cn(
                                            'flex cursor-pointer items-center gap-2',
                                            widgetEl.widgetStayVisible && 'cursor-not-allowed opacity-45'
                                          )}
                                        >
                                          <input
                                            type="checkbox"
                                            aria-label="Loop animation"
                                            disabled={Boolean(widgetEl.widgetStayVisible)}
                                            checked={Boolean(widgetEl.widgetAnimLoop)}
                                            onChange={(e) =>
                                              updateWidget({ widgetAnimLoop: e.target.checked })
                                            }
                                            className="accent-violet-400"
                                          />
                                          <span>Loop Animation</span>
                                        </label>
                                        {renderResetBtn(
                                          () => updateWidget({ widgetAnimLoop: undefined }),
                                          widgetEl.widgetAnimLoop !== undefined
                                        )}
                                      </div>

                                      <div className="flex items-center justify-between gap-2 text-[0.72rem] text-text-secondary">
                                        <label className="flex cursor-pointer items-center gap-2">
                                          <input
                                            type="checkbox"
                                            aria-label="Stay on screen"
                                            checked={Boolean(widgetEl.widgetStayVisible)}
                                            onChange={(e) =>
                                              updateWidget({
                                                widgetStayVisible: e.target.checked,
                                                ...(e.target.checked ? { widgetAnimLoop: false } : {})
                                              })
                                            }
                                            className="accent-violet-400"
                                          />
                                          <span>Stay on Screen</span>
                                        </label>
                                        {renderResetBtn(
                                          () => updateWidget({ widgetStayVisible: undefined }),
                                          widgetEl.widgetStayVisible !== undefined
                                        )}
                                      </div>
                                    </div>
                                  </div>
                                );
                              })()}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                
};
