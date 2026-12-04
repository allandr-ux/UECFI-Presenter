import React, { useEffect, useState } from "react";
import type { NameplateStyle, WidgetIconType } from "../../shared/types";
import { NAMEPLATE_PRESETS, type NameplateFieldOverrides } from "../data/nameplatePresets";

function renderWidgetIcon(icon: WidgetIconType, s: number, color: string): React.ReactNode {
  if (icon === 'none') return null;
  if (icon === 'dot') {
    return (
      <span
        aria-hidden="true"
        style={{
          width: `${Math.max(3, 6 * s)}px`,
          height: `${Math.max(3, 6 * s)}px`,
          borderRadius: '50%',
          background: color,
          flexShrink: 0
        }}
      />
    );
  }
  if (icon === 'diamond') {
    return (
      <span
        aria-hidden="true"
        style={{
          width: `${Math.max(4, 8 * s)}px`,
          height: `${Math.max(4, 8 * s)}px`,
          background: color,
          transform: 'rotate(45deg)',
          flexShrink: 0
        }}
      />
    );
  }
  if (icon === 'cross') {
    return (
      <span
        aria-hidden="true"
        style={{
          width: `${11 * s}px`,
          height: `${14 * s}px`,
          position: 'relative',
          flexShrink: 0
        }}
      >
        <span
          style={{
            position: 'absolute',
            background: color,
            borderRadius: '1px',
            width: `${Math.max(1.5, 2 * s)}px`,
            height: `${14 * s}px`,
            left: `${4.5 * s}px`,
            top: 0
          }}
        />
        <span
          style={{
            position: 'absolute',
            background: color,
            borderRadius: '1px',
            width: `${10 * s}px`,
            height: `${Math.max(1.5, 2 * s)}px`,
            left: `${0.5 * s}px`,
            top: `${4 * s}px`
          }}
        />
      </span>
    );
  }
  const size = Math.max(8, 12 * s);
  const paths: Record<'star' | 'sparkle' | 'book' | 'flame', string> = {
    star: 'M12 2l2.9 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l7.1-1.01L12 2z',
    sparkle: 'M12 2l2.2 7.8L22 12l-7.8 2.2L12 22l-2.2-7.8L2 12l7.8-2.2L12 2z',
    book: 'M4 5.5A2.5 2.5 0 0 1 6.5 3H11v16H6.5A2.5 2.5 0 0 0 4 21V5.5zm16 0A2.5 2.5 0 0 0 17.5 3H13v16h4.5a2.5 2.5 0 0 1 2.5 2V5.5z',
    flame: 'M12.5 2c.5 3.5-2.5 5.5-2.5 8.5 0 1.4.9 2.5 2 2.5 1.7 0 2.5-1.5 2.5-3.2 2.2 1.6 3.5 4 3.5 6.4 0 3.2-2.7 5.8-6 5.8s-6-2.6-6-5.8c0-3.8 2.6-7.6 6.5-14.2z'
  };
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={color}
      style={{ flexShrink: 0 }}
    >
      <path d={paths[icon]} />
    </svg>
  );
}

export const SpeakerNameplate: React.FC<{
  participant: { title?: string; name?: string; centroOrPosition?: string };
  style?: NameplateStyle;
  scale: number;
  fullBox?: boolean;
  animKey?: string;
  disableAnimation?: boolean;
  previewAnimation?: boolean;
  overrides?: NameplateFieldOverrides;
}> = ({
  participant,
  style = 'classic',
  scale: s,
  fullBox = false,
  animKey = '',
  disableAnimation = false,
  previewAnimation = false,
  overrides
}) => {
  const animSec = Math.max(0.3, Math.min(10, overrides?.widgetAnimDuration ?? 1.2));
  const staySec = Math.max(0.5, Math.min(60, overrides?.widgetStayDuration ?? 5.6));
  const shouldStay = Boolean(overrides?.widgetStayVisible);
  const shouldLoop = !shouldStay && (overrides?.widgetAnimLoop ?? previewAnimation);
  const baseCycleSec = animSec / 0.15; // 15% in, 70% hold, 15% out
  const useMidPause = !shouldLoop && (shouldStay || staySec > baseCycleSec * 0.7);
  const cycleSec = useMidPause ? baseCycleSec : Math.max(0.8, animSec * 2 + staySec);
  const delayMs = previewAnimation ? 0 : 520;

  const [animPhase, setAnimPhase] = useState<'running' | 'paused'>('running');

  useEffect(() => {
    setAnimPhase('running');
    if (disableAnimation || !useMidPause) return;
    const midPointMs = delayMs + baseCycleSec * 500;
    const pauseTimer = window.setTimeout(() => {
      setAnimPhase('paused');
    }, midPointMs);
    let resumeTimer: number | undefined;
    if (!shouldStay) {
      const extraHoldMs = Math.max(0, (staySec - baseCycleSec * 0.7) * 1000);
      resumeTimer = window.setTimeout(() => {
        setAnimPhase('running');
      }, midPointMs + extraHoldMs);
    }
    return () => {
      window.clearTimeout(pauseTimer);
      if (resumeTimer !== undefined) window.clearTimeout(resumeTimer);
    };
  }, [
    disableAnimation,
    useMidPause,
    delayMs,
    baseCycleSec,
    shouldStay,
    staySec,
    animKey,
    style,
    participant.name,
    participant.title
  ]);

  const resolveAnim = (name: string, easing = 'cubic-bezier(0.22, 1, 0.36, 1)') =>
    disableAnimation
      ? undefined
      : `${name} ${cycleSec.toFixed(2)}s ${easing} ${delayMs}ms ${shouldLoop ? 'infinite' : '1'} both`;

  const content = (() => {
  const preset = NAMEPLATE_PRESETS[style] ?? NAMEPLATE_PRESETS.classic;
  const accent = overrides?.widgetAccentColor;
  const fontFamily = overrides?.fontFamily || "'Inter', sans-serif";
  const titleFont = overrides?.widgetTitleFontFamily || overrides?.fontFamily;
  const nameFont = overrides?.widgetNameFontFamily || overrides?.fontFamily;
  const centroFont = overrides?.widgetCentroFontFamily || overrides?.fontFamily;
  const boxBgOverride = overrides?.widgetBgColor;
  const titleBgOverride = overrides?.widgetTitleBgColor;
  const centroBgOverride = overrides?.widgetCentroBgColor;
  const borderColOverride = overrides?.widgetBorderColor;
  const titleColor = overrides?.widgetTitleColor ?? preset.titleColor;
  const titleSize = preset.titleSize;
  const nameColor = overrides?.widgetNameColor ?? preset.nameColor;
  const nameSize = preset.nameSize;
  const centroColor = overrides?.widgetCentroColor ?? preset.centroColor;
  const centroSize = preset.centroSize;

  if (style === 'ribbons') {
    const ribbonAccent = accent || preset.accentColor;
    const ribbonTitleBg =
      accent && accent !== preset.accentColor
        ? accent
        : 'linear-gradient(90deg, #d97706, #b45309)';
    return (
      <div
        key={`${participant.name ?? ''}-${participant.title ?? ''}-${animKey}-ribbons`}
        style={{
          ...(fullBox
            ? { width: 'max-content', display: 'inline-flex' }
            : { position: 'absolute', bottom: '8%', left: '5%', maxWidth: '88%', display: 'inline-flex' }),
          flexDirection: 'column',
          alignItems: 'flex-start',
          justifyContent: 'center',
          gap: `${4 * s}px`,
          fontFamily: overrides?.fontFamily || "'Montserrat', sans-serif"
        }}
      >
        {participant.title && (
          <div
            style={{
              background: titleBgOverride ?? ribbonTitleBg,
              color: titleColor,
              fontSize: `${titleSize * s}px`,
              ...(titleFont ? { fontFamily: titleFont } : {}),
              fontWeight: preset.titleWeight,
              textTransform: 'uppercase',
              letterSpacing: preset.titleTracking,
              padding: `${4 * s}px ${14 * s}px`,
              borderRadius: `${4 * s}px`,
              boxShadow: `0 ${6 * s}px ${16 * s}px rgba(217, 119, 6, 0.4)`,
              whiteSpace: 'nowrap',
              animation: resolveAnim('lt2TitleAnim')
            }}
          >
            {participant.title}
          </div>
        )}
        <div
          style={{
            background: boxBgOverride ?? preset.boxBg,
            color: nameColor,
            fontFamily: nameFont || "'Playfair Display', serif",
            fontSize: `${nameSize * s}px`,
            fontWeight: preset.nameWeight,
            lineHeight: 1.15,
            padding: preset.boxPadding(s),
            borderLeft: `${Math.max(2, preset.barWidth * s)}px solid ${ribbonAccent}`,
            borderRadius: preset.boxRadius(s),
            boxShadow: preset.boxShadow(s),
            whiteSpace: 'nowrap',
            animation: resolveAnim('lt2NameAnim')
          }}
        >
          {participant.name ?? ''}
        </div>
        {participant.centroOrPosition && (
          <div
            style={{
              background: centroBgOverride ?? '#f8fafc',
              color: centroColor,
              fontSize: `${centroSize * s}px`,
              ...(centroFont ? { fontFamily: centroFont } : {}),
              fontWeight: 700,
              letterSpacing: '0.04em',
              padding: `${5 * s}px ${18 * s}px`,
              borderRadius: `${4 * s}px`,
              boxShadow: `0 ${8 * s}px ${20 * s}px rgba(0, 0, 0, 0.3)`,
              whiteSpace: 'nowrap',
              animation: resolveAnim('lt2DesigAnim')
            }}
          >
            {participant.centroOrPosition}
          </div>
        )}
      </div>
    );
  }

  if (style === 'bluePill') {
    const pillBg =
      accent && accent !== preset.accentColor
        ? accent
        : 'linear-gradient(135deg, #2563eb, #1d4ed8)';
    return (
      <div
        key={`${participant.name ?? ''}-${participant.title ?? ''}-${animKey}-bluePill`}
        style={{
          ...(fullBox
            ? { width: 'max-content', display: 'inline-flex' }
            : { position: 'absolute', bottom: '8%', left: '5%', maxWidth: '88%', display: 'inline-flex' }),
          flexDirection: 'column',
          alignItems: 'flex-start',
          justifyContent: 'center',
          fontFamily: overrides?.fontFamily || "'Montserrat', sans-serif"
        }}
      >
        {participant.title && (
          <div
            style={{
              background: titleBgOverride ?? pillBg,
              color: titleColor,
              fontSize: `${titleSize * s}px`,
              ...(titleFont ? { fontFamily: titleFont } : {}),
              fontWeight: preset.titleWeight,
              textTransform: 'uppercase',
              letterSpacing: preset.titleTracking,
              padding: `${5 * s}px ${16 * s}px`,
              borderRadius: '999px',
              marginBottom: `${-10 * s}px`,
              marginLeft: `${16 * s}px`,
              zIndex: 2,
              boxShadow: `0 ${4 * s}px ${12 * s}px rgba(37, 99, 235, 0.45)`,
              whiteSpace: 'nowrap',
              animation: resolveAnim('lt3Pill', 'cubic-bezier(0.34, 1.56, 0.64, 1)')
            }}
          >
            {participant.title}
          </div>
        )}
        <div
          style={{
            background: boxBgOverride ?? preset.boxBg,
            color: nameColor,
            padding: preset.boxPadding(s),
            borderRadius: preset.boxRadius(s),
            boxShadow: preset.boxShadow(s),
            animation: resolveAnim('lt3Card')
          }}
        >
          <div
            style={{
              fontSize: `${nameSize * s}px`,
              ...(nameFont ? { fontFamily: nameFont } : {}),
              fontWeight: preset.nameWeight,
              color: nameColor,
              lineHeight: 1.2,
              whiteSpace: 'nowrap'
            }}
          >
            {participant.name ?? ''}
          </div>
          {participant.centroOrPosition && (
            <div
              style={{
                fontSize: `${centroSize * s}px`,
              ...(centroFont ? { fontFamily: centroFont } : {}),
                fontWeight: 600,
                color: centroColor,
                marginTop: `${2 * s}px`,
                whiteSpace: 'nowrap'
              }}
            >
              {participant.centroOrPosition}
            </div>
          )}
        </div>
      </div>
    );
  }

  if (style === 'minimalist') {
    const lineColor = accent || preset.accentColor;
    return (
      <div
        key={`${participant.name ?? ''}-${participant.title ?? ''}-${animKey}-minimalist`}
        style={{
          ...(fullBox
            ? { width: 'max-content', display: 'inline-flex' }
            : { position: 'absolute', bottom: '8%', left: '5%', maxWidth: '88%', display: 'inline-flex' }),
          flexDirection: 'column',
          alignItems: 'flex-start',
          justifyContent: 'center',
          padding: preset.boxPadding(s),
          background: boxBgOverride ?? preset.boxBg,
          borderRadius: preset.boxRadius(s),
          fontFamily: overrides?.fontFamily || "'Inter', sans-serif",
          animation: resolveAnim('lt4Fade', 'ease-in-out')
        }}
      >
        {participant.title && (
          <div
            style={{
              fontSize: `${titleSize * s}px`,
              ...(titleFont ? { fontFamily: titleFont } : {}),
              fontWeight: preset.titleWeight,
              textTransform: 'uppercase',
              letterSpacing: preset.titleTracking,
              color: titleColor,
              whiteSpace: 'nowrap'
            }}
          >
            {participant.title}
          </div>
        )}
        <div
          style={{
            fontSize: `${nameSize * s}px`,
              ...(nameFont ? { fontFamily: nameFont } : {}),
            fontWeight: preset.nameWeight,
            color: nameColor,
            lineHeight: 1.15,
            textShadow: '0 2px 10px rgba(0,0,0,0.6)',
            whiteSpace: 'nowrap'
          }}
        >
          {participant.name ?? ''}
        </div>
        <div
          style={{
            height: `${Math.max(1, 2 * s)}px`,
            width: '100%',
            background: `linear-gradient(90deg, ${lineColor}, rgba(255,255,255,0.2), transparent)`,
            margin: `${6 * s}px 0`,
            transformOrigin: 'left center',
            animation: resolveAnim('lt4Line', 'cubic-bezier(0.16, 1, 0.3, 1)')
          }}
        />
        {participant.centroOrPosition && (
          <div
            style={{
              fontSize: `${centroSize * s}px`,
              ...(centroFont ? { fontFamily: centroFont } : {}),
              fontWeight: 500,
              color: centroColor,
              textShadow: '0 2px 8px rgba(0,0,0,0.7)',
              whiteSpace: 'nowrap'
            }}
          >
            {participant.centroOrPosition}
          </div>
        )}
      </div>
    );
  }

  if (style === 'splitMask') {
    const spineBg = preset.barBg(accent);
    const spineGlow = `0 0 ${18 * s}px ${accent ? `${accent}99` : 'rgba(56, 189, 248, 0.6)'}`;
    return (
      <div
        key={`${participant.name ?? ''}-${participant.title ?? ''}-${animKey}-splitMask`}
        style={{
          ...(fullBox
            ? { width: 'max-content', display: 'inline-flex' }
            : { position: 'absolute', bottom: '8%', left: '5%', maxWidth: '88%', display: 'inline-flex' }),
          alignItems: 'center',
          gap: `${16 * s}px`,
          fontFamily: overrides?.fontFamily || "'Inter', sans-serif"
        }}
      >
        <div
          style={{
            width: `${Math.max(2, preset.barWidth * s)}px`,
            height: `${76 * s}px`,
            background: spineBg,
            borderRadius: '99px',
            boxShadow: spineGlow,
            flexShrink: 0,
            animation: resolveAnim('lt5SpineAnim', 'cubic-bezier(0.16, 1, 0.3, 1)')
          }}
        />
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: `${3 * s}px`,
            background: boxBgOverride ?? preset.boxBg,
            padding: preset.boxPadding(s),
            borderRadius: preset.boxRadius(s)
          }}
        >
          {participant.title && (
            <div style={{ overflow: 'hidden' }}>
              <span
                style={{
                  display: 'inline-block',
                  fontSize: `${titleSize * s}px`,
              ...(titleFont ? { fontFamily: titleFont } : {}),
                  fontWeight: preset.titleWeight,
                  textTransform: 'uppercase',
                  letterSpacing: preset.titleTracking,
                  color: titleColor,
                  whiteSpace: 'nowrap',
                  animation: resolveAnim('lt5TitleSlide')
                }}
              >
                {participant.title}
              </span>
            </div>
          )}
          <div style={{ overflow: 'hidden' }}>
            <span
              style={{
                display: 'inline-block',
                fontSize: `${nameSize * s}px`,
              ...(nameFont ? { fontFamily: nameFont } : {}),
                fontWeight: preset.nameWeight,
                color: nameColor,
                lineHeight: 1.15,
                whiteSpace: 'nowrap',
                animation: resolveAnim('lt5NameSlide')
              }}
            >
              {participant.name ?? ''}
            </span>
          </div>
          {participant.centroOrPosition && (
            <div style={{ overflow: 'hidden' }}>
              <span
                style={{
                  display: 'inline-block',
                  fontSize: `${centroSize * s}px`,
              ...(centroFont ? { fontFamily: centroFont } : {}),
                  fontWeight: 500,
                  color: centroColor,
                  whiteSpace: 'nowrap',
                  animation: resolveAnim('lt5DesigSlide')
                }}
              >
                {participant.centroOrPosition}
              </span>
            </div>
          )}
        </div>
      </div>
    );
  }

  if (style === 'youthRevival') {
    const stripeBg =
      accent && accent !== preset.accentColor
        ? accent
        : 'linear-gradient(90deg, #ec4899, #8b5cf6)';
    const bannerAccent = accent || preset.accentColor;
    return (
      <div
        key={`${participant.name ?? ''}-${participant.title ?? ''}-${animKey}-youthRevival`}
        style={{
          ...(fullBox
            ? { width: 'max-content', display: 'inline-flex' }
            : { position: 'absolute', bottom: '8%', left: '5%', maxWidth: '88%', display: 'inline-flex' }),
          flexDirection: 'column',
          alignItems: 'flex-start',
          justifyContent: 'center',
          transform: 'skewX(-10deg)',
          fontFamily: overrides?.fontFamily || "'Montserrat', sans-serif",
          animation: resolveAnim('lt6Slant', 'cubic-bezier(0.16, 1, 0.3, 1)')
        }}
      >
        {participant.title && (
          <div
            style={{
              background: titleBgOverride ?? stripeBg,
              color: titleColor,
              display: 'inline-block',
              padding: `${4 * s}px ${18 * s}px`,
              fontSize: `${titleSize * s}px`,
              ...(titleFont ? { fontFamily: titleFont } : {}),
              fontWeight: preset.titleWeight,
              textTransform: 'uppercase',
              letterSpacing: preset.titleTracking
            }}
          >
            <div style={{ transform: 'skewX(10deg)', whiteSpace: 'nowrap' }}>
              {participant.title}
            </div>
          </div>
        )}
        <div
          style={{
            background: boxBgOverride ?? preset.boxBg,
            color: nameColor,
            padding: preset.boxPadding(s),
            borderLeft: `${Math.max(2, preset.barWidth * s)}px solid ${bannerAccent}`,
            boxShadow: preset.boxShadow(s)
          }}
        >
          <div style={{ transform: 'skewX(10deg)' }}>
            <div
              style={{
                fontSize: `${nameSize * s}px`,
              ...(nameFont ? { fontFamily: nameFont } : {}),
                fontWeight: preset.nameWeight,
                textTransform: 'uppercase',
                lineHeight: 1.1,
                whiteSpace: 'nowrap'
              }}
            >
              {participant.name ?? ''}
            </div>
            {participant.centroOrPosition && (
              <div
                style={{
                  fontSize: `${centroSize * s}px`,
              ...(centroFont ? { fontFamily: centroFont } : {}),
                  fontWeight: 700,
                  color: centroColor,
                  marginTop: `${3 * s}px`,
                  textTransform: 'uppercase',
                  letterSpacing: '0.06em',
                  whiteSpace: 'nowrap'
                }}
              >
                {participant.centroOrPosition}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (style === 'triLayerDeck') {
    const deckAccent = accent || preset.accentColor;
    const deckBorder = accent ? `1px solid ${accent}59` : preset.boxBorder;
    return (
      <div
        key={`${participant.name ?? ''}-${participant.title ?? ''}-${animKey}-triLayerDeck`}
        style={{
          ...(fullBox
            ? { width: 'max-content', display: 'inline-flex' }
            : { position: 'absolute', bottom: '8%', left: '5%', maxWidth: '88%', display: 'inline-flex' }),
          flexDirection: 'column',
          alignItems: 'flex-start',
          justifyContent: 'center',
          fontFamily: overrides?.fontFamily || "'Montserrat', sans-serif"
        }}
      >
        {participant.title && (
          <div
            style={{
              background: titleBgOverride ?? deckAccent,
              color: titleColor,
              fontSize: `${titleSize * s}px`,
              ...(titleFont ? { fontFamily: titleFont } : {}),
              fontWeight: preset.titleWeight,
              textTransform: 'uppercase',
              letterSpacing: preset.titleTracking,
              padding: `${4 * s}px ${14 * s}px`,
              borderRadius: `${6 * s}px ${6 * s}px 0 0`,
              marginLeft: `${14 * s}px`,
              whiteSpace: 'nowrap',
              animation: resolveAnim('lt7TitleDrop', 'cubic-bezier(0.34, 1.56, 0.64, 1)')
            }}
          >
            {participant.title}
          </div>
        )}
        <div
          style={{
            background: boxBgOverride ?? preset.boxBg,
            border: deckBorder,
            padding: preset.boxPadding(s),
            borderRadius: preset.boxRadius(s),
            boxShadow: preset.boxShadow(s),
            zIndex: 2,
            animation: resolveAnim('lt7NameExpand')
          }}
        >
          <div
            style={{
              fontSize: `${nameSize * s}px`,
              ...(nameFont ? { fontFamily: nameFont } : {}),
              fontWeight: preset.nameWeight,
              color: nameColor,
              lineHeight: 1.15,
              whiteSpace: 'nowrap'
            }}
          >
            {participant.name ?? ''}
          </div>
        </div>
        {participant.centroOrPosition && (
          <div
            style={{
              background: centroBgOverride ?? 'linear-gradient(90deg, #1e293b, #334155)',
              color: centroColor,
              fontFamily: centroFont || "'Inter', sans-serif",
              fontSize: `${centroSize * s}px`,
              fontWeight: 600,
              padding: `${6 * s}px ${20 * s}px`,
              borderRadius: `0 0 ${8 * s}px ${8 * s}px`,
              marginLeft: `${14 * s}px`,
              borderLeft: `${Math.max(2, preset.barWidth * s)}px solid ${accent || '#38bdf8'}`,
              whiteSpace: 'nowrap',
              animation: resolveAnim('lt7DesigDrop')
            }}
          >
            {participant.centroOrPosition}
          </div>
        )}
      </div>
    );
  }

  if (style === 'kineticBlocks') {
    const chipBg = accent || preset.accentColor;
    const desigBorderColor = accent || '#84cc16';
    return (
      <div
        key={`${participant.name ?? ''}-${participant.title ?? ''}-${animKey}-kineticBlocks`}
        style={{
          ...(fullBox
            ? { width: 'max-content', display: 'inline-flex' }
            : { position: 'absolute', bottom: '8%', left: '5%', maxWidth: '88%', display: 'inline-flex' }),
          flexDirection: 'column',
          alignItems: 'flex-start',
          justifyContent: 'center',
          gap: `${5 * s}px`,
          fontFamily: overrides?.fontFamily || "'Inter', sans-serif"
        }}
      >
        {participant.title && (
          <div
            style={{
              background: titleBgOverride ?? chipBg,
              color: titleColor,
              fontSize: `${titleSize * s}px`,
              ...(titleFont ? { fontFamily: titleFont } : {}),
              fontWeight: preset.titleWeight,
              textTransform: 'uppercase',
              letterSpacing: preset.titleTracking,
              padding: `${5 * s}px ${14 * s}px`,
              borderRadius: '999px',
              boxShadow: `0 ${6 * s}px ${16 * s}px rgba(101, 163, 13, 0.4)`,
              whiteSpace: 'nowrap',
              animation: resolveAnim('lt8ChipPop', 'cubic-bezier(0.34, 1.56, 0.64, 1)')
            }}
          >
            {participant.title}
          </div>
        )}
        <div
          style={{
            background: boxBgOverride ?? preset.boxBg,
            color: nameColor,
            fontFamily: nameFont || "'Playfair Display', serif",
            fontSize: `${nameSize * s}px`,
            fontWeight: preset.nameWeight,
            lineHeight: 1.15,
            padding: preset.boxPadding(s),
            borderRadius: preset.boxRadius(s),
            boxShadow: preset.boxShadow(s),
            whiteSpace: 'nowrap',
            animation: resolveAnim('lt8NameGlide')
          }}
        >
          {participant.name ?? ''}
        </div>
        {participant.centroOrPosition && (
          <div
            style={{
              background: centroBgOverride ?? 'rgba(28, 25, 23, 0.9)',
              color: centroColor,
              fontSize: `${centroSize * s}px`,
              ...(centroFont ? { fontFamily: centroFont } : {}),
              fontWeight: 500,
              padding: `${6 * s}px ${20 * s}px`,
              borderRadius: `${8 * s}px`,
              borderLeft: `${Math.max(2, preset.barWidth * s)}px solid ${desigBorderColor}`,
              whiteSpace: 'nowrap',
              animation: resolveAnim('lt8DesigGlide')
            }}
          >
            {participant.centroOrPosition}
          </div>
        )}
      </div>
    );
  }

  if (style === 'goldFoilFrame') {
    const cornerColor = accent || preset.accentColor;
    const cornerBorder = `${Math.max(1.5, 2 * s)}px`;
    const frameBorder = accent ? `1px solid ${accent}a6` : preset.boxBorder;
    return (
      <div
        key={`${participant.name ?? ''}-${participant.title ?? ''}-${animKey}-goldFoilFrame`}
        style={{
          ...(fullBox
            ? { width: 'max-content', display: 'inline-flex', position: 'relative' }
            : { position: 'absolute', bottom: '8%', left: '5%', maxWidth: '88%', display: 'inline-flex' }),
          flexDirection: 'column',
          alignItems: 'flex-start',
          justifyContent: 'center',
          fontFamily: overrides?.fontFamily || "'Cinzel', serif",
          background: boxBgOverride ?? preset.boxBg,
          border: frameBorder,
          padding: preset.boxPadding(s),
          boxShadow: preset.boxShadow(s),
          animation: resolveAnim('lt9Cinema')
        }}
      >
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            top: `${5 * s}px`,
            left: `${5 * s}px`,
            width: `${10 * s}px`,
            height: `${10 * s}px`,
            borderColor: cornerColor,
            borderStyle: 'solid',
            borderWidth: `${cornerBorder} 0 0 ${cornerBorder}`,
            pointerEvents: 'none'
          }}
        />
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            bottom: `${5 * s}px`,
            right: `${5 * s}px`,
            width: `${10 * s}px`,
            height: `${10 * s}px`,
            borderColor: cornerColor,
            borderStyle: 'solid',
            borderWidth: `0 ${cornerBorder} ${cornerBorder} 0`,
            pointerEvents: 'none'
          }}
        />
        {participant.title && (
          <div
            style={{
              fontFamily: titleFont || "'Montserrat', sans-serif",
              fontSize: `${titleSize * s}px`,
              fontWeight: preset.titleWeight,
              letterSpacing: preset.titleTracking,
              textTransform: 'uppercase',
              color: titleColor,
              whiteSpace: 'nowrap'
            }}
          >
            {participant.title}
          </div>
        )}
        <div
          style={{
            fontSize: `${nameSize * s}px`,
              ...(nameFont ? { fontFamily: nameFont } : {}),
            fontWeight: preset.nameWeight,
            color: nameColor,
            letterSpacing: '0.04em',
            margin: `${3 * s}px 0`,
            lineHeight: 1.15,
            whiteSpace: 'nowrap'
          }}
        >
          {participant.name ?? ''}
        </div>
        {participant.centroOrPosition && (
          <div
            style={{
              fontFamily: centroFont || "'Inter', sans-serif",
              fontSize: `${centroSize * s}px`,
              letterSpacing: '0.1em',
              textTransform: 'uppercase',
              color: centroColor,
              whiteSpace: 'nowrap'
            }}
          >
            {participant.centroOrPosition}
          </div>
        )}
      </div>
    );
  }

  if (style === 'sanctuaryGoldNavy') {
    const bodyBorder = accent ? `1px solid ${accent}47` : preset.boxBorder;
    return (
      <div
        key={`${participant.name ?? ''}-${participant.title ?? ''}-${animKey}-sanctuaryGoldNavy`}
        style={{
          ...(fullBox
            ? { width: 'max-content', display: 'inline-flex' }
            : { position: 'absolute', bottom: '8%', left: '5%', maxWidth: '88%', display: 'inline-flex' }),
          alignItems: 'stretch',
          fontFamily: overrides?.fontFamily || "'Plus Jakarta Sans', sans-serif",
          filter: `drop-shadow(0 ${14 * s}px ${28 * s}px rgba(0, 0, 0, 0.45))`
        }}
      >
        <div
          style={{
            width: `${Math.max(2, preset.barWidth * s)}px`,
            background: preset.barBg(accent),
            borderRadius: preset.barRadius(s),
            transformOrigin: 'bottom',
            flexShrink: 0,
            animation: resolveAnim('lt01Bar')
          }}
        />
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            background: boxBgOverride ?? preset.boxBg,
            border: bodyBorder,
            borderLeft: 'none',
            borderRadius: preset.boxRadius(s),
            padding: preset.boxPadding(s),
            animation: resolveAnim('lt01Body')
          }}
        >
          {participant.title && (
            <div
              style={{
                fontSize: `${titleSize * s}px`,
              ...(titleFont ? { fontFamily: titleFont } : {}),
                fontWeight: preset.titleWeight,
                letterSpacing: preset.titleTracking,
                textTransform: 'uppercase',
                color: titleColor,
                marginBottom: `${3 * s}px`,
                whiteSpace: 'nowrap'
              }}
            >
              {participant.title}
            </div>
          )}
          <div
            style={{
              fontFamily: nameFont || "'Cinzel', serif",
              fontSize: `${nameSize * s}px`,
              fontWeight: preset.nameWeight,
              letterSpacing: '0.03em',
              color: nameColor,
              lineHeight: 1.15,
              whiteSpace: 'nowrap'
            }}
          >
            {participant.name ?? ''}
          </div>
          {participant.centroOrPosition && (
            <div
              style={{
                fontSize: `${centroSize * s}px`,
              ...(centroFont ? { fontFamily: centroFont } : {}),
                fontWeight: 500,
                color: centroColor,
                marginTop: `${4 * s}px`,
                whiteSpace: 'nowrap'
              }}
            >
              {participant.centroOrPosition}
            </div>
          )}
        </div>
      </div>
    );
  }

  if (style === 'staggeredFrosted') {
    const roleBorder = accent ? `1px solid ${accent}47` : '1px solid rgba(251, 191, 36, 0.28)';
    return (
      <div
        key={`${participant.name ?? ''}-${participant.title ?? ''}-${animKey}-staggeredFrosted`}
        style={{
          ...(fullBox
            ? { width: 'max-content', display: 'inline-flex' }
            : { position: 'absolute', bottom: '8%', left: '5%', maxWidth: '88%', display: 'inline-flex' }),
          flexDirection: 'column',
          alignItems: 'flex-start',
          justifyContent: 'center',
          gap: `${6 * s}px`,
          fontFamily: overrides?.fontFamily || "'Plus Jakarta Sans', sans-serif"
        }}
      >
        {participant.title && (
          <div
            style={{
              background: titleBgOverride ?? preset.barBg(accent),
              color: titleColor,
              fontSize: `${titleSize * s}px`,
              ...(titleFont ? { fontFamily: titleFont } : {}),
              fontWeight: preset.titleWeight,
              letterSpacing: preset.titleTracking,
              textTransform: 'uppercase',
              padding: `${4 * s}px ${14 * s}px`,
              borderRadius: '999px',
              boxShadow: `0 ${8 * s}px ${20 * s}px rgba(245, 158, 11, 0.35)`,
              whiteSpace: 'nowrap',
              animation: resolveAnim('lt02Title')
            }}
          >
            {participant.title}
          </div>
        )}
        <div
          style={{
            background: boxBgOverride ?? preset.boxBg,
            backdropFilter: preset.backdropBlur,
            WebkitBackdropFilter: preset.backdropBlur,
            border: borderColOverride ? `1px solid ${borderColOverride}` : preset.boxBorder,
            borderRadius: preset.boxRadius(s),
            padding: preset.boxPadding(s),
            fontSize: `${nameSize * s}px`,
              ...(nameFont ? { fontFamily: nameFont } : {}),
            fontWeight: preset.nameWeight,
            color: nameColor,
            letterSpacing: '-0.02em',
            lineHeight: 1.15,
            boxShadow: preset.boxShadow(s),
            whiteSpace: 'nowrap',
            animation: resolveAnim('lt02Name')
          }}
        >
          {participant.name ?? ''}
        </div>
        {participant.centroOrPosition && (
          <div
            style={{
              background: centroBgOverride ?? 'rgba(30, 41, 59, 0.82)',
              backdropFilter: 'blur(10px)',
              WebkitBackdropFilter: 'blur(10px)',
              border: roleBorder,
              borderRadius: `${8 * s}px`,
              padding: `${5 * s}px ${16 * s}px`,
              fontSize: `${centroSize * s}px`,
              ...(centroFont ? { fontFamily: centroFont } : {}),
              fontWeight: 600,
              color: centroColor,
              whiteSpace: 'nowrap',
              animation: resolveAnim('lt02Role')
            }}
          >
            {participant.centroOrPosition}
          </div>
        )}
      </div>
    );
  }

  if (style === 'liturgicalTriBlock') {
    const barColor = accent || preset.accentColor;
    return (
      <div
        key={`${participant.name ?? ''}-${participant.title ?? ''}-${animKey}-liturgicalTriBlock`}
        style={{
          ...(fullBox
            ? { width: 'max-content', display: 'inline-flex' }
            : { position: 'absolute', bottom: '8%', left: '5%', maxWidth: '88%', display: 'inline-flex' }),
          flexDirection: 'column',
          alignItems: 'flex-start',
          justifyContent: 'center',
          fontFamily: overrides?.fontFamily || "'Inter', sans-serif",
          filter: `drop-shadow(0 ${14 * s}px ${26 * s}px rgba(0, 0, 0, 0.4))`
        }}
      >
        {participant.title && (
          <div
            style={{
              background: titleBgOverride ?? '#fef3c7',
              color: titleColor,
              padding: `${5 * s}px ${16 * s}px`,
              borderRadius: `${6 * s}px ${6 * s}px 0 0`,
              fontSize: `${titleSize * s}px`,
              ...(titleFont ? { fontFamily: titleFont } : {}),
              fontWeight: preset.titleWeight,
              letterSpacing: preset.titleTracking,
              textTransform: 'uppercase',
              whiteSpace: 'nowrap',
              animation: resolveAnim('lt03Title')
            }}
          >
            {participant.title}
          </div>
        )}
        <div
          style={{
            background: boxBgOverride ?? preset.boxBg,
            color: nameColor,
            borderLeft: `${Math.max(2, preset.barWidth * s)}px solid ${barColor}`,
            padding: preset.boxPadding(s),
            borderRadius: preset.boxRadius(s),
            fontSize: `${nameSize * s}px`,
              ...(nameFont ? { fontFamily: nameFont } : {}),
            fontWeight: preset.nameWeight,
            letterSpacing: '-0.02em',
            lineHeight: 1.15,
            whiteSpace: 'nowrap',
            animation: resolveAnim('lt03Name')
          }}
        >
          {participant.name ?? ''}
        </div>
        {participant.centroOrPosition && (
          <div
            style={{
              background: centroBgOverride ?? '#1e293b',
              color: centroColor,
              padding: `${6 * s}px ${18 * s}px`,
              borderRadius: `0 0 ${8 * s}px ${8 * s}px`,
              fontSize: `${centroSize * s}px`,
              ...(centroFont ? { fontFamily: centroFont } : {}),
              fontWeight: 600,
              whiteSpace: 'nowrap',
              animation: resolveAnim('lt03Role')
            }}
          >
            {participant.centroOrPosition}
          </div>
        )}
      </div>
    );
  }

  if (style === 'baselineMask') {
    const barColor = accent || preset.accentColor;
    return (
      <div
        key={`${participant.name ?? ''}-${participant.title ?? ''}-${animKey}-baselineMask`}
        style={{
          ...(fullBox
            ? { width: 'max-content', display: 'inline-flex' }
            : { position: 'absolute', bottom: '8%', left: '5%', maxWidth: '88%', display: 'inline-flex' }),
          alignItems: 'center',
          background: boxBgOverride ?? preset.boxBg,
          borderRadius: preset.boxRadius(s),
          padding: preset.boxPadding(s),
          borderLeft: `${Math.max(2, preset.barWidth * s)}px solid ${barColor}`,
          boxShadow: preset.boxShadow(s),
          animation: resolveAnim('lt04Card')
        }}
      >
        <div>
          {participant.title && (
            <div style={{ overflow: 'hidden' }}>
              <div
                style={{
                  fontFamily: titleFont || "'Inter', sans-serif",
                  fontSize: `${titleSize * s}px`,
                  fontWeight: preset.titleWeight,
                  letterSpacing: preset.titleTracking,
                  textTransform: 'uppercase',
                  color: titleColor,
                  whiteSpace: 'nowrap',
                  animation: resolveAnim('lt04Title')
                }}
              >
                {participant.title}
              </div>
            </div>
          )}
          <div style={{ overflow: 'hidden' }}>
            <div
              style={{
                fontFamily: nameFont || "'Cormorant Garamond', serif",
                fontSize: `${nameSize * s}px`,
                fontWeight: preset.nameWeight,
                color: nameColor,
                lineHeight: 1.08,
                margin: `${2 * s}px 0`,
                whiteSpace: 'nowrap',
                animation: resolveAnim('lt04Name')
              }}
            >
              {participant.name ?? ''}
            </div>
          </div>
          {participant.centroOrPosition && (
            <div style={{ overflow: 'hidden' }}>
              <div
                style={{
                  fontFamily: centroFont || "'Inter', sans-serif",
                  fontSize: `${centroSize * s}px`,
                  fontWeight: 600,
                  letterSpacing: '0.06em',
                  textTransform: 'uppercase',
                  color: centroColor,
                  whiteSpace: 'nowrap',
                  animation: resolveAnim('lt04Role')
                }}
              >
                {participant.centroOrPosition}
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  if (style === 'luminousMulti') {
    const topBarColor = accent || preset.accentColor;
    const cardBorder = accent ? `1px solid ${accent}59` : preset.boxBorder;
    const badgeBg = accent ? `${accent}2e` : 'rgba(245, 158, 11, 0.18)';
    const badgeBorder = accent ? `1px solid ${accent}73` : '1px solid rgba(251, 191, 36, 0.45)';
    return (
      <div
        key={`${participant.name ?? ''}-${participant.title ?? ''}-${animKey}-luminousMulti`}
        style={{
          ...(fullBox
            ? { width: 'max-content', display: 'inline-flex' }
            : { position: 'absolute', bottom: '8%', left: '5%', maxWidth: '88%', display: 'inline-flex' }),
          flexDirection: 'column',
          alignItems: 'flex-start',
          justifyContent: 'center',
          background: boxBgOverride ?? preset.boxBg,
          border: cardBorder,
          borderTop: `${Math.max(2, preset.barWidth * s)}px solid ${topBarColor}`,
          borderRadius: preset.boxRadius(s),
          padding: preset.boxPadding(s),
          fontFamily: overrides?.fontFamily || "'Plus Jakarta Sans', sans-serif",
          boxShadow: preset.boxShadow(s),
          overflow: 'hidden',
          animation: resolveAnim('lt05Box')
        }}
      >
        {participant.title && (
          <div
            style={{
              display: 'inline-block',
              background: titleBgOverride ?? badgeBg,
              border: badgeBorder,
              color: titleColor,
              fontSize: `${titleSize * s}px`,
              ...(titleFont ? { fontFamily: titleFont } : {}),
              fontWeight: preset.titleWeight,
              letterSpacing: preset.titleTracking,
              textTransform: 'uppercase',
              padding: `${3 * s}px ${10 * s}px`,
              borderRadius: `${6 * s}px`,
              marginBottom: `${6 * s}px`,
              whiteSpace: 'nowrap',
              animation: resolveAnim('lt05Title')
            }}
          >
            {participant.title}
          </div>
        )}
        <div
          style={{
            fontSize: `${nameSize * s}px`,
              ...(nameFont ? { fontFamily: nameFont } : {}),
            fontWeight: preset.nameWeight,
            color: nameColor,
            lineHeight: 1.15,
            whiteSpace: 'nowrap',
            animation: resolveAnim('lt05Name')
          }}
        >
          {participant.name ?? ''}
        </div>
        {participant.centroOrPosition && (
          <div
            style={{
              fontSize: `${centroSize * s}px`,
              ...(centroFont ? { fontFamily: centroFont } : {}),
              fontWeight: 500,
              color: centroColor,
              marginTop: `${4 * s}px`,
              whiteSpace: 'nowrap',
              animation: resolveAnim('lt05Role')
            }}
          >
            {participant.centroOrPosition}
          </div>
        )}
      </div>
    );
  }

  if (style === 'minimalistLineDot') {
    const dotColor = accent || preset.accentColor;
    return (
      <div
        key={`${participant.name ?? ''}-${participant.title ?? ''}-${animKey}-minimalistLineDot`}
        style={{
          ...(fullBox
            ? { width: 'max-content', display: 'inline-flex' }
            : { position: 'absolute', bottom: '8%', left: '5%', maxWidth: '88%', display: 'inline-flex' }),
          alignItems: 'stretch',
          gap: `${16 * s}px`,
          fontFamily: overrides?.fontFamily || "'Inter', sans-serif",
          textShadow: '0 2px 12px rgba(0, 0, 0, 0.75)'
        }}
      >
        <div
          style={{
            width: `${Math.max(2, preset.barWidth * s)}px`,
            background: preset.barBg(accent),
            borderRadius: '99px',
            transformOrigin: 'top',
            flexShrink: 0,
            animation: resolveAnim('lt06Line')
          }}
        />
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            padding: `${2 * s}px 0`,
            animation: resolveAnim('lt06Content')
          }}
        >
          {participant.title && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: `${8 * s}px`,
                fontSize: `${titleSize * s}px`,
              ...(titleFont ? { fontFamily: titleFont } : {}),
                fontWeight: preset.titleWeight,
                letterSpacing: preset.titleTracking,
                textTransform: 'uppercase',
                color: titleColor,
                whiteSpace: 'nowrap'
              }}
            >
              {renderWidgetIcon(overrides?.widgetIcon ?? 'dot', s, dotColor)}
              <span>{participant.title}</span>
            </div>
          )}
          <div
            style={{
              fontSize: `${nameSize * s}px`,
              ...(nameFont ? { fontFamily: nameFont } : {}),
              fontWeight: preset.nameWeight,
              color: nameColor,
              letterSpacing: '-0.02em',
              lineHeight: 1.15,
              margin: `${2 * s}px 0`,
              whiteSpace: 'nowrap'
            }}
          >
            {participant.name ?? ''}
          </div>
          {participant.centroOrPosition && (
            <div
              style={{
                fontSize: `${centroSize * s}px`,
              ...(centroFont ? { fontFamily: centroFont } : {}),
                fontWeight: 500,
                color: centroColor,
                whiteSpace: 'nowrap'
              }}
            >
              {participant.centroOrPosition}
            </div>
          )}
        </div>
      </div>
    );
  }

  if (style === 'splitPlateTrio') {
    const titlePlateBg =
      accent && accent !== '#d97706' ? accent : 'linear-gradient(90deg, #d97706, #f59e0b)';
    return (
      <div
        key={`${participant.name ?? ''}-${participant.title ?? ''}-${animKey}-splitPlateTrio`}
        style={{
          ...(fullBox
            ? { width: 'max-content', display: 'inline-flex' }
            : { position: 'absolute', bottom: '8%', left: '5%', maxWidth: '88%', display: 'inline-flex' }),
          flexDirection: 'column',
          alignItems: 'flex-start',
          gap: `${4 * s}px`,
          filter: `drop-shadow(0 ${16 * s}px ${32 * s}px rgba(0, 0, 0, 0.45))`
        }}
      >
        {participant.title && (
          <div
            style={{
              background: titleBgOverride ?? titlePlateBg,
              color: titleColor,
              fontFamily: titleFont || "'Inter', sans-serif",
              fontSize: `${titleSize * s}px`,
              fontWeight: preset.titleWeight,
              letterSpacing: preset.titleTracking,
              textTransform: 'uppercase',
              padding: `${4 * s}px ${14 * s}px`,
              borderRadius: `${6 * s}px`,
              transformOrigin: 'left center',
              whiteSpace: 'nowrap',
              animation: resolveAnim('lt07Title')
            }}
          >
            {participant.title}
          </div>
        )}
        <div
          style={{
            background: boxBgOverride ?? preset.boxBg,
            border: borderColOverride ? `1px solid ${borderColOverride}` : preset.boxBorder,
            color: nameColor,
            fontFamily: nameFont || "'Cinzel', serif",
            fontSize: `${nameSize * s}px`,
            fontWeight: preset.nameWeight,
            padding: `${10 * s}px ${24 * s}px`,
            borderRadius: `${8 * s}px`,
            lineHeight: 1.15,
            transformOrigin: 'left center',
            whiteSpace: 'nowrap',
            animation: resolveAnim('lt07Name')
          }}
        >
          {participant.name ?? ''}
        </div>
        {participant.centroOrPosition && (
          <div
            style={{
              background: centroBgOverride ?? '#fefce8',
              color: centroColor,
              fontFamily: centroFont || "'Cormorant Garamond', serif",
              fontStyle: 'italic',
              fontSize: `${centroSize * s}px`,
              fontWeight: 700,
              padding: `${4 * s}px ${16 * s}px`,
              borderRadius: `${6 * s}px`,
              transformOrigin: 'top center',
              whiteSpace: 'nowrap',
              animation: resolveAnim('lt07Role')
            }}
          >
            {participant.centroOrPosition}
          </div>
        )}
      </div>
    );
  }

  if (style === 'modernKineticPills') {
    const titlePillBg =
      accent && accent !== '#2563eb' ? accent : 'linear-gradient(135deg, #2563eb 0%, #4f46e5 100%)';
    return (
      <div
        key={`${participant.name ?? ''}-${participant.title ?? ''}-${animKey}-modernKineticPills`}
        style={{
          ...(fullBox
            ? { width: 'max-content', display: 'inline-flex' }
            : { position: 'absolute', bottom: '8%', left: '5%', maxWidth: '88%', display: 'inline-flex' }),
          flexDirection: 'column',
          alignItems: 'flex-start',
          gap: `${6 * s}px`,
          fontFamily: overrides?.fontFamily || "'Plus Jakarta Sans', sans-serif"
        }}
      >
        {participant.title && (
          <div
            style={{
              background: titleBgOverride ?? titlePillBg,
              color: titleColor,
              fontSize: `${titleSize * s}px`,
              ...(titleFont ? { fontFamily: titleFont } : {}),
              fontWeight: preset.titleWeight,
              letterSpacing: preset.titleTracking,
              textTransform: 'uppercase',
              padding: `${5 * s}px ${14 * s}px`,
              borderRadius: '999px',
              boxShadow: `0 ${8 * s}px ${18 * s}px rgba(37, 99, 235, 0.35)`,
              whiteSpace: 'nowrap',
              animation: resolveAnim('lt08Title', 'cubic-bezier(0.34, 1.56, 0.64, 1)')
            }}
          >
            {participant.title}
          </div>
        )}
        <div
          style={{
            background: boxBgOverride ?? preset.boxBg,
            color: nameColor,
            fontSize: `${nameSize * s}px`,
              ...(nameFont ? { fontFamily: nameFont } : {}),
            fontWeight: preset.nameWeight,
            padding: `${10 * s}px ${24 * s}px`,
            borderRadius: '999px',
            lineHeight: 1.15,
            boxShadow: `0 ${16 * s}px ${32 * s}px rgba(0, 0, 0, 0.32)`,
            whiteSpace: 'nowrap',
            animation: resolveAnim('lt08Name', 'cubic-bezier(0.34, 1.56, 0.64, 1)')
          }}
        >
          {participant.name ?? ''}
        </div>
        {participant.centroOrPosition && (
          <div
            style={{
              background: centroBgOverride ?? 'rgba(15, 23, 42, 0.9)',
              border: '1px solid rgba(255, 255, 255, 0.18)',
              color: centroColor,
              fontSize: `${centroSize * s}px`,
              ...(centroFont ? { fontFamily: centroFont } : {}),
              fontWeight: 700,
              padding: `${5 * s}px ${16 * s}px`,
              borderRadius: '999px',
              boxShadow: `0 ${10 * s}px ${22 * s}px rgba(0, 0, 0, 0.3)`,
              whiteSpace: 'nowrap',
              animation: resolveAnim('lt08Role', 'cubic-bezier(0.34, 1.56, 0.64, 1)')
            }}
          >
            {participant.centroOrPosition}
          </div>
        )}
      </div>
    );
  }

  if (style === 'dynamicConferenceSlash') {
    const tagBg =
      accent && accent !== '#8b5cf6' ? accent : 'linear-gradient(90deg, #6366f1, #a855f7)';
    return (
      <div
        key={`${participant.name ?? ''}-${participant.title ?? ''}-${animKey}-dynamicConferenceSlash`}
        style={{
          ...(fullBox
            ? { width: 'max-content', display: 'inline-flex' }
            : { position: 'absolute', bottom: '8%', left: '5%', maxWidth: '88%', display: 'inline-flex' }),
          flexDirection: 'column',
          alignItems: 'flex-start',
          fontFamily: overrides?.fontFamily || "'Plus Jakarta Sans', sans-serif"
        }}
      >
        {participant.title && (
          <div
            style={{
              background: titleBgOverride ?? tagBg,
              color: titleColor,
              fontSize: `${titleSize * s}px`,
              ...(titleFont ? { fontFamily: titleFont } : {}),
              fontWeight: preset.titleWeight,
              letterSpacing: preset.titleTracking,
              textTransform: 'uppercase',
              padding: `${4 * s}px ${16 * s}px`,
              transform: 'skewX(-12deg)',
              marginLeft: `${8 * s}px`,
              boxShadow: `0 ${6 * s}px ${16 * s}px rgba(99, 102, 241, 0.4)`,
              animation: resolveAnim('lt09Tag')
            }}
          >
            <span style={{ display: 'inline-block', transform: 'skewX(12deg)', whiteSpace: 'nowrap' }}>
              {participant.title}
            </span>
          </div>
        )}
        <div
          style={{
            background: boxBgOverride ?? preset.boxBg,
            borderLeft: `${Math.max(2, preset.barWidth * s)}px solid ${accent || '#8b5cf6'}`,
            padding: preset.boxPadding(s),
            transform: 'skewX(-12deg)',
            marginTop: participant.title ? `${-2 * s}px` : 0,
            boxShadow: preset.boxShadow(s),
            animation: resolveAnim('lt09Main')
          }}
        >
          <div style={{ transform: 'skewX(12deg)' }}>
            <div
              style={{
                fontSize: `${nameSize * s}px`,
              ...(nameFont ? { fontFamily: nameFont } : {}),
                fontWeight: preset.nameWeight,
                color: nameColor,
                textTransform: 'uppercase',
                letterSpacing: '0.02em',
                lineHeight: 1.15,
                whiteSpace: 'nowrap'
              }}
            >
              {participant.name ?? ''}
            </div>
            {participant.centroOrPosition && (
              <div
                style={{
                  fontSize: `${centroSize * s}px`,
              ...(centroFont ? { fontFamily: centroFont } : {}),
                  fontWeight: 600,
                  color: centroColor,
                  marginTop: `${2 * s}px`,
                  whiteSpace: 'nowrap'
                }}
              >
                {participant.centroOrPosition}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (style === 'sereneDawnHorizon') {
    return (
      <div
        key={`${participant.name ?? ''}-${participant.title ?? ''}-${animKey}-sereneDawnHorizon`}
        style={{
          ...(fullBox
            ? { width: 'max-content', display: 'inline-flex' }
            : { position: 'absolute', bottom: '8%', left: '5%', maxWidth: '88%', display: 'inline-flex' }),
          flexDirection: 'column',
          fontFamily: overrides?.fontFamily || "'Plus Jakarta Sans', sans-serif"
        }}
      >
        <div
          style={{
            background: boxBgOverride ?? preset.boxBg,
            padding: preset.boxPadding(s),
            borderRadius: preset.boxRadius(s),
            animation: resolveAnim('lt10Box')
          }}
        >
          {participant.title && (
            <div
              style={{
                fontSize: `${titleSize * s}px`,
              ...(titleFont ? { fontFamily: titleFont } : {}),
                fontWeight: preset.titleWeight,
                letterSpacing: preset.titleTracking,
                textTransform: 'uppercase',
                color: titleColor,
                marginBottom: `${3 * s}px`,
                whiteSpace: 'nowrap'
              }}
            >
              {participant.title}
            </div>
          )}
          <div
            style={{
              fontSize: `${nameSize * s}px`,
              ...(nameFont ? { fontFamily: nameFont } : {}),
              fontWeight: preset.nameWeight,
              color: nameColor,
              lineHeight: 1.15,
              whiteSpace: 'nowrap'
            }}
          >
            {participant.name ?? ''}
          </div>
          {participant.centroOrPosition && (
            <div
              style={{
                fontSize: `${centroSize * s}px`,
              ...(centroFont ? { fontFamily: centroFont } : {}),
                fontWeight: 500,
                color: centroColor,
                marginTop: `${3 * s}px`,
                whiteSpace: 'nowrap'
              }}
            >
              {participant.centroOrPosition}
            </div>
          )}
        </div>
        <div
          style={{
            height: `${Math.max(2, preset.barWidth * s)}px`,
            borderRadius: preset.barRadius(s),
            background: preset.barBg(accent),
            transformOrigin: 'center',
            animation: resolveAnim('lt10Horizon')
          }}
        />
      </div>
    );
  }

  if (style === 'modernSanctuaryGoldNavy') {
    return (
      <div
        key={`${participant.name ?? ''}-${participant.title ?? ''}-${animKey}-modernSanctuaryGoldNavy`}
        style={{
          ...(fullBox
            ? { width: 'max-content', display: 'inline-flex' }
            : { position: 'absolute', bottom: '8%', left: '5%', maxWidth: '88%', display: 'inline-flex' }),
          alignItems: 'stretch',
          fontFamily: overrides?.fontFamily || "'Montserrat', sans-serif",
          filter: preset.boxShadow(s)
        }}
      >
        <div
          style={{
            width: `${Math.max(2, preset.barWidth * s)}px`,
            background: preset.barBg(accent),
            borderRadius: preset.barRadius(s),
            transformOrigin: 'bottom',
            flexShrink: 0,
            animation: resolveAnim('lt1BarLifecycle')
          }}
        />
        <div
          style={{
            background: boxBgOverride ?? preset.boxBg,
            borderTop: '1px solid rgba(251, 191, 36, 0.35)',
            borderRight: '1px solid rgba(255, 255, 255, 0.12)',
            borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
            padding: preset.boxPadding(s),
            borderRadius: preset.boxRadius(s),
            overflow: 'hidden',
            animation: resolveAnim('lt1CardLifecycle')
          }}
        >
          {participant.title && (
            <div
              style={{
                display: 'inline-block',
                fontSize: `${titleSize * s}px`,
              ...(titleFont ? { fontFamily: titleFont } : {}),
                fontWeight: preset.titleWeight,
                letterSpacing: preset.titleTracking,
                textTransform: 'uppercase',
                color: titleColor,
                marginBottom: `${3 * s}px`,
                whiteSpace: 'nowrap',
                animation: resolveAnim('lt1TextSlide')
              }}
            >
              {participant.title}
            </div>
          )}
          <div
            style={{
              fontSize: `${nameSize * s}px`,
              ...(nameFont ? { fontFamily: nameFont } : {}),
              fontWeight: preset.nameWeight,
              color: nameColor,
              lineHeight: 1.15,
              letterSpacing: '-0.01em',
              whiteSpace: 'nowrap',
              animation: resolveAnim('lt1TextSlide')
            }}
          >
            {participant.name ?? ''}
          </div>
          {participant.centroOrPosition && (
            <div
              style={{
                fontSize: `${centroSize * s}px`,
              ...(centroFont ? { fontFamily: centroFont } : {}),
                fontWeight: 500,
                color: centroColor,
                marginTop: `${4 * s}px`,
                letterSpacing: '0.03em',
                whiteSpace: 'nowrap',
                animation: resolveAnim('lt1TextSlide')
              }}
            >
              {participant.centroOrPosition}
            </div>
          )}
        </div>
      </div>
    );
  }

  if (style === 'minimalistGlassmorphism') {
    const pillBg =
      accent && accent !== '#ffffff' ? accent : 'rgba(255, 255, 255, 0.2)';
    return (
      <div
        key={`${participant.name ?? ''}-${participant.title ?? ''}-${animKey}-minimalistGlassmorphism`}
        style={{
          ...(fullBox
            ? { width: 'max-content', display: 'inline-flex', position: 'relative' }
            : { position: 'absolute', bottom: '8%', left: '5%', maxWidth: '88%', display: 'inline-flex' }),
          flexDirection: 'column',
          padding: preset.boxPadding(s),
          borderRadius: preset.boxRadius(s),
          background: boxBgOverride ?? preset.boxBg,
          backdropFilter: preset.backdropBlur,
          WebkitBackdropFilter: preset.backdropBlur,
          border: borderColOverride ? `1px solid ${borderColOverride}` : preset.boxBorder,
          boxShadow: preset.boxShadow(s),
          overflow: 'hidden',
          fontFamily: overrides?.fontFamily || "'Inter', sans-serif",
          animation: resolveAnim('lt2GlassLifecycle', 'cubic-bezier(0.16, 1, 0.3, 1)')
        }}
      >
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            top: 0,
            left: '-120%',
            width: '65%',
            height: '100%',
            background: 'linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.35), transparent)',
            transform: 'skewX(-22deg)',
            pointerEvents: 'none',
            animation: resolveAnim('lt2LightSweep', 'ease-in-out')
          }}
        />
        {participant.title && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: `${8 * s}px`,
              marginBottom: `${4 * s}px`
            }}
          >
            <span
              style={{
                fontSize: `${titleSize * s}px`,
              ...(titleFont ? { fontFamily: titleFont } : {}),
                fontWeight: preset.titleWeight,
                textTransform: 'uppercase',
                letterSpacing: preset.titleTracking,
                color: titleColor,
                background: titleBgOverride ?? pillBg,
                padding: `${2 * s}px ${9 * s}px`,
                borderRadius: '999px',
                whiteSpace: 'nowrap'
              }}
            >
              {participant.title}
            </span>
          </div>
        )}
        <div
          style={{
            fontSize: `${nameSize * s}px`,
              ...(nameFont ? { fontFamily: nameFont } : {}),
            fontWeight: preset.nameWeight,
            color: nameColor,
            textShadow: `0 ${2 * s}px ${10 * s}px rgba(0, 0, 0, 0.25)`,
            lineHeight: 1.2,
            whiteSpace: 'nowrap'
          }}
        >
          {participant.name ?? ''}
        </div>
        {participant.centroOrPosition && (
          <div
            style={{
              fontSize: `${centroSize * s}px`,
              ...(centroFont ? { fontFamily: centroFont } : {}),
              fontWeight: 500,
              color: centroColor,
              marginTop: `${3 * s}px`,
              whiteSpace: 'nowrap'
            }}
          >
            {participant.centroOrPosition}
          </div>
        )}
      </div>
    );
  }

  if (style === 'contemporaryWorshipGradient') {
    const pillBg =
      accent && accent !== '#8b5cf6' ? accent : 'linear-gradient(90deg, #ec4899 0%, #8b5cf6 100%)';
    return (
      <div
        key={`${participant.name ?? ''}-${participant.title ?? ''}-${animKey}-contemporaryWorshipGradient`}
        style={{
          ...(fullBox
            ? { width: 'max-content', display: 'inline-flex' }
            : { position: 'absolute', bottom: '8%', left: '5%', maxWidth: '88%', display: 'inline-flex' }),
          flexDirection: 'column',
          alignItems: 'flex-start',
          fontFamily: overrides?.fontFamily || "'Inter', sans-serif"
        }}
      >
        {participant.title && (
          <div
            style={{
              background: titleBgOverride ?? pillBg,
              color: titleColor,
              fontSize: `${titleSize * s}px`,
              ...(titleFont ? { fontFamily: titleFont } : {}),
              fontWeight: preset.titleWeight,
              letterSpacing: preset.titleTracking,
              textTransform: 'uppercase',
              padding: `${4 * s}px ${14 * s}px`,
              borderRadius: '999px',
              marginBottom: `${-10 * s}px`,
              marginLeft: `${16 * s}px`,
              zIndex: 2,
              boxShadow: `0 ${6 * s}px ${16 * s}px rgba(139, 92, 246, 0.45)`,
              whiteSpace: 'nowrap',
              animation: resolveAnim('lt4PillPop', 'cubic-bezier(0.34, 1.56, 0.64, 1)')
            }}
          >
            {participant.title}
          </div>
        )}
        <div
          style={{
            background: boxBgOverride ?? preset.boxBg,
            border: borderColOverride ? `1px solid ${borderColOverride}` : preset.boxBorder,
            padding: preset.boxPadding(s),
            borderRadius: preset.boxRadius(s),
            boxShadow: preset.boxShadow(s),
            animation: resolveAnim('lt4CardSwipe')
          }}
        >
          <div
            style={{
              fontSize: `${nameSize * s}px`,
              ...(nameFont ? { fontFamily: nameFont } : {}),
              fontWeight: preset.nameWeight,
              color: nameColor,
              letterSpacing: '-0.015em',
              whiteSpace: 'nowrap'
            }}
          >
            {participant.name ?? ''}
          </div>
          {participant.centroOrPosition && (
            <div
              style={{
                fontSize: `${centroSize * s}px`,
              ...(centroFont ? { fontFamily: centroFont } : {}),
                fontWeight: 500,
                color: centroColor,
                marginTop: `${2 * s}px`,
                whiteSpace: 'nowrap'
              }}
            >
              {participant.centroOrPosition}
            </div>
          )}
        </div>
      </div>
    );
  }

  if (style === 'boldBroadcastRibbon') {
    const ribbonAccent = accent || preset.accentColor;
    return (
      <div
        key={`${participant.name ?? ''}-${participant.title ?? ''}-${animKey}-boldBroadcastRibbon`}
        style={{
          ...(fullBox
            ? { width: 'max-content', display: 'inline-flex' }
            : { position: 'absolute', bottom: '8%', left: '5%', maxWidth: '88%', display: 'inline-flex' }),
          flexDirection: 'column',
          alignItems: 'flex-start',
          fontFamily: overrides?.fontFamily || "'Montserrat', sans-serif",
          filter: preset.boxShadow(s)
        }}
      >
        {participant.title && (
          <div
            style={{
              background: titleBgOverride ?? ribbonAccent,
              color: titleColor,
              fontSize: `${titleSize * s}px`,
              ...(titleFont ? { fontFamily: titleFont } : {}),
              fontWeight: preset.titleWeight,
              letterSpacing: preset.titleTracking,
              textTransform: 'uppercase',
              padding: `${4 * s}px ${22 * s}px ${4 * s}px ${16 * s}px`,
              clipPath: `polygon(0 0, calc(100% - ${10 * s}px) 0, 100% 100%, 0% 100%)`,
              whiteSpace: 'nowrap',
              animation: resolveAnim('lt5TopSlide')
            }}
          >
            {participant.title}
          </div>
        )}
        <div
          style={{
            background: boxBgOverride ?? preset.boxBg,
            borderLeft: `${Math.max(2, preset.barWidth * s)}px solid ${ribbonAccent}`,
            padding: preset.boxPadding(s),
            clipPath: `polygon(0 0, calc(100% - ${14 * s}px) 0, 100% 100%, 0% 100%)`,
            animation: resolveAnim('lt5MainSlide')
          }}
        >
          <div
            style={{
              fontSize: `${nameSize * s}px`,
              ...(nameFont ? { fontFamily: nameFont } : {}),
              fontWeight: preset.nameWeight,
              color: nameColor,
              textTransform: 'uppercase',
              letterSpacing: '0.02em',
              lineHeight: 1.15,
              whiteSpace: 'nowrap'
            }}
          >
            {participant.name ?? ''}
          </div>
        </div>
        {participant.centroOrPosition && (
          <div
            style={{
              background: centroBgOverride ?? '#334155',
              color: centroColor,
              fontSize: `${centroSize * s}px`,
              ...(centroFont ? { fontFamily: centroFont } : {}),
              fontWeight: 600,
              letterSpacing: '0.06em',
              padding: `${5 * s}px ${26 * s}px ${5 * s}px ${18 * s}px`,
              clipPath: `polygon(0 0, calc(100% - ${10 * s}px) 0, 100% 100%, 0% 100%)`,
              whiteSpace: 'nowrap',
              animation: resolveAnim('lt5SubSlide')
            }}
          >
            {participant.centroOrPosition}
          </div>
        )}
      </div>
    );
  }

  if (style === 'sacredLightReveal') {
    return (
      <div
        key={`${participant.name ?? ''}-${participant.title ?? ''}-${animKey}-sacredLightReveal`}
        style={{
          ...(fullBox
            ? { width: 'max-content', display: 'inline-flex', position: 'relative' }
            : { position: 'absolute', bottom: '8%', left: '5%', maxWidth: '88%', display: 'inline-flex' }),
          flexDirection: 'column',
          padding: preset.boxPadding(s),
          fontFamily: overrides?.fontFamily || "'Inter', sans-serif",
          animation: resolveAnim('lt6AuraLifecycle', 'ease-in-out')
        }}
      >
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: 0,
            background: boxBgOverride ?? preset.boxBg,
            borderRadius: preset.boxRadius(s),
            pointerEvents: 'none'
          }}
        />
        <div style={{ position: 'relative', zIndex: 1 }}>
          {participant.title && (
            <div
              style={{
                fontSize: `${titleSize * s}px`,
              ...(titleFont ? { fontFamily: titleFont } : {}),
                fontWeight: preset.titleWeight,
                letterSpacing: preset.titleTracking,
                textTransform: 'uppercase',
                color: titleColor,
                textShadow: `0 0 ${14 * s}px rgba(251, 191, 36, 0.65)`,
                whiteSpace: 'nowrap'
              }}
            >
              {participant.title}
            </div>
          )}
          <div
            style={{
              fontSize: `${nameSize * s}px`,
              ...(nameFont ? { fontFamily: nameFont } : {}),
              fontWeight: preset.nameWeight,
              color: nameColor,
              letterSpacing: '0.01em',
              margin: `${2 * s}px 0 ${4 * s}px`,
              textShadow: `0 ${2 * s}px ${14 * s}px rgba(0, 0, 0, 0.55)`,
              whiteSpace: 'nowrap'
            }}
          >
            {participant.name ?? ''}
          </div>
          <div
            style={{
              height: `${Math.max(1.5, preset.barWidth * s)}px`,
              width: '100%',
              background: preset.barBg(accent),
              boxShadow: `0 0 ${10 * s}px rgba(253, 230, 138, 0.6)`,
              marginBottom: `${5 * s}px`,
              transformOrigin: 'left',
              animation: resolveAnim('lt6Beam')
            }}
          />
          {participant.centroOrPosition && (
            <div
              style={{
                fontSize: `${centroSize * s}px`,
              ...(centroFont ? { fontFamily: centroFont } : {}),
                fontWeight: 500,
                color: centroColor,
                letterSpacing: '0.05em',
                whiteSpace: 'nowrap'
              }}
            >
              {participant.centroOrPosition}
            </div>
          )}
        </div>
      </div>
    );
  }

  if (style === 'architecturalSplitBar') {
    const pillarColor = accent || preset.accentColor;
    return (
      <div
        key={`${participant.name ?? ''}-${participant.title ?? ''}-${animKey}-architecturalSplitBar`}
        style={{
          ...(fullBox
            ? { width: 'max-content', display: 'inline-flex' }
            : { position: 'absolute', bottom: '8%', left: '5%', maxWidth: '88%', display: 'inline-flex' }),
          alignItems: 'center',
          gap: `${12 * s}px`,
          fontFamily: overrides?.fontFamily || "'Inter', sans-serif"
        }}
      >
        <div
          style={{
            width: `${Math.max(2, preset.barWidth * s)}px`,
            height: `${68 * s}px`,
            borderRadius: '99px',
            background: pillarColor,
            boxShadow: `0 0 ${16 * s}px rgba(56, 189, 248, 0.55)`,
            flexShrink: 0,
            animation: resolveAnim('lt7Pillar')
          }}
        />
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: `${5 * s}px`
          }}
        >
          <div
            style={{
              background: boxBgOverride ?? preset.boxBg,
              border: borderColOverride ? `1px solid ${borderColOverride}` : preset.boxBorder,
              padding: preset.boxPadding(s),
              borderRadius: preset.boxRadius(s),
              display: 'flex',
              alignItems: 'baseline',
              gap: `${10 * s}px`,
              animation: resolveAnim('lt7TierTop')
            }}
          >
            {participant.title && (
              <span
                style={{
                  fontSize: `${titleSize * s}px`,
              ...(titleFont ? { fontFamily: titleFont } : {}),
                  fontWeight: preset.titleWeight,
                  textTransform: 'uppercase',
                  letterSpacing: preset.titleTracking,
                  color: titleColor,
                  whiteSpace: 'nowrap'
                }}
              >
                {participant.title}
              </span>
            )}
            <span
              style={{
                fontSize: `${nameSize * s}px`,
              ...(nameFont ? { fontFamily: nameFont } : {}),
                fontWeight: preset.nameWeight,
                color: nameColor,
                whiteSpace: 'nowrap'
              }}
            >
              {participant.name ?? ''}
            </span>
          </div>
          {participant.centroOrPosition && (
            <div
              style={{
                alignSelf: 'flex-start',
                background: centroBgOverride ?? 'rgba(30, 41, 59, 0.92)',
                border: '1px solid rgba(255, 255, 255, 0.12)',
                padding: `${5 * s}px ${18 * s}px`,
                borderRadius: `${6 * s}px`,
                fontSize: `${centroSize * s}px`,
              ...(centroFont ? { fontFamily: centroFont } : {}),
                fontWeight: 500,
                color: centroColor,
                whiteSpace: 'nowrap',
                animation: resolveAnim('lt7TierBottom')
              }}
            >
              {participant.centroOrPosition}
            </div>
          )}
        </div>
      </div>
    );
  }

  if (style === 'stainedAccent') {
    const borderCol = accent || preset.accentColor;
    return (
      <div
        key={`${participant.name ?? ''}-${participant.title ?? ''}-${animKey}-stainedAccent`}
        style={{
          ...(fullBox
            ? { width: 'max-content', display: 'inline-flex', position: 'relative' }
            : { position: 'absolute', bottom: '8%', left: '5%', maxWidth: '88%', display: 'inline-flex' }),
          flexDirection: 'column',
          background: boxBgOverride ?? preset.boxBg,
          border: `1.5px solid ${borderCol}`,
          boxShadow: preset.boxShadow(s),
          padding: preset.boxPadding(s),
          borderRadius: preset.boxRadius(s),
          overflow: 'hidden',
          animation: resolveAnim('lt10CathedralLifecycle')
        }}
      >
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            bottom: 0,
            width: `${Math.max(2, preset.barWidth * s)}px`,
            background: preset.barBg(accent),
            pointerEvents: 'none'
          }}
        />
        {participant.title && (
          <div
            style={{
              fontFamily: titleFont || "'Cinzel', Georgia, serif",
              fontSize: `${titleSize * s}px`,
              fontWeight: preset.titleWeight,
              letterSpacing: preset.titleTracking,
              textTransform: 'uppercase',
              color: titleColor,
              whiteSpace: 'nowrap'
            }}
          >
            {participant.title}
          </div>
        )}
        <div
          style={{
            fontFamily: nameFont || "'Cinzel', Georgia, serif",
            fontSize: `${nameSize * s}px`,
            fontWeight: preset.nameWeight,
            color: nameColor,
            letterSpacing: '0.03em',
            marginTop: `${2 * s}px`,
            whiteSpace: 'nowrap'
          }}
        >
          {participant.name ?? ''}
        </div>
        {participant.centroOrPosition && (
          <div
            style={{
              fontFamily: centroFont || "'Inter', sans-serif",
              fontSize: `${centroSize * s}px`,
              fontWeight: 500,
              color: centroColor,
              marginTop: `${3 * s}px`,
              letterSpacing: '0.04em',
              whiteSpace: 'nowrap'
            }}
          >
            {participant.centroOrPosition}
          </div>
        )}
      </div>
    );
  }

  if (style === 'modernSanctuary') {
    return (
      <div
        key={`${participant.name ?? ''}-${participant.title ?? ''}-${animKey}-modernSanctuary`}
        style={{
          ...(fullBox
            ? { width: 'max-content', display: 'inline-flex' }
            : { position: 'absolute', bottom: '8%', left: '5%', maxWidth: '88%', display: 'inline-flex' }),
          alignItems: 'stretch',
          fontFamily: overrides?.fontFamily || "'Plus Jakarta Sans', sans-serif"
        }}
      >
        <div
          style={{
            width: `${Math.max(2, preset.barWidth * s)}px`,
            background: preset.barBg(accent),
            borderRadius: preset.barRadius(s),
            boxShadow: `0 0 ${18 * s}px rgba(245, 158, 11, 0.55)`,
            transformOrigin: 'bottom',
            flexShrink: 0,
            animation: resolveAnim('lt01-bar')
          }}
        />
        <div
          style={{
            marginLeft: `${14 * s}px`,
            padding: preset.boxPadding(s),
            background: boxBgOverride ?? preset.boxBg,
            backdropFilter: preset.backdropBlur,
            WebkitBackdropFilter: preset.backdropBlur,
            border: borderColOverride ? `1px solid ${borderColOverride}` : preset.boxBorder,
            borderLeft: '2px solid rgba(251, 191, 36, 0.5)',
            borderRadius: preset.boxRadius(s),
            boxShadow: preset.boxShadow(s),
            animation: resolveAnim('lt01-card')
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'baseline',
              gap: `${10 * s}px`,
              animation: resolveAnim('lt01-text')
            }}
          >
            {participant.title && (
              <span
                style={{
                  fontSize: `${titleSize * s}px`,
              ...(titleFont ? { fontFamily: titleFont } : {}),
                  fontWeight: preset.titleWeight,
                  textTransform: 'uppercase',
                  letterSpacing: preset.titleTracking,
                  color: titleColor,
                  whiteSpace: 'nowrap'
                }}
              >
                {participant.title}
              </span>
            )}
            <span
              style={{
                fontSize: `${nameSize * s}px`,
              ...(nameFont ? { fontFamily: nameFont } : {}),
                fontWeight: preset.nameWeight,
                color: nameColor,
                letterSpacing: '-0.02em',
                lineHeight: 1.15,
                whiteSpace: 'nowrap'
              }}
            >
              {participant.name ?? ''}
            </span>
          </div>
          {participant.centroOrPosition && (
            <div
              style={{
                marginTop: `${4 * s}px`,
                fontSize: `${centroSize * s}px`,
              ...(centroFont ? { fontFamily: centroFont } : {}),
                fontWeight: 500,
                color: centroColor,
                letterSpacing: '0.04em',
                whiteSpace: 'nowrap',
                animation: resolveAnim('lt01-text')
              }}
            >
              {participant.centroOrPosition}
            </div>
          )}
        </div>
      </div>
    );
  }

  if (style === 'classicCathedral') {
    const diamondBg = accent && accent !== '#ca8a04' ? accent : '#fde047';
    return (
      <div
        key={`${participant.name ?? ''}-${participant.title ?? ''}-${animKey}-classicCathedral`}
        style={{
          ...(fullBox
            ? { width: 'max-content', display: 'inline-flex', position: 'relative' }
            : { position: 'absolute', bottom: '8%', left: '5%', maxWidth: '88%', display: 'inline-flex' }),
          alignItems: 'center'
        }}
      >
        <div
          style={{
            width: `${Math.max(2, preset.barWidth * s)}px`,
            height: `${78 * s}px`,
            background: preset.barBg(accent),
            position: 'relative',
            flexShrink: 0,
            animation: resolveAnim('lt02-crest', 'ease-in-out')
          }}
        >
          <div
            aria-hidden="true"
            style={{
              position: 'absolute',
              top: '50%',
              left: '50%',
              width: `${Math.max(4, 12 * s)}px`,
              height: `${Math.max(4, 12 * s)}px`,
              background: diamondBg,
              transform: 'translate(-50%, -50%) rotate(45deg)',
              boxShadow: `0 0 ${10 * s}px rgba(250, 204, 21, 0.6)`
            }}
          />
        </div>
        <div
          style={{
            background: boxBgOverride ?? preset.boxBg,
            borderTop: '1px solid #d4af37',
            borderBottom: '2px solid #b48a28',
            borderRight: '1px solid rgba(212, 175, 55, 0.45)',
            padding: preset.boxPadding(s),
            boxShadow: preset.boxShadow(s),
            animation: resolveAnim('lt02-reveal', 'cubic-bezier(0.25, 1, 0.5, 1)')
          }}
        >
          <div
            style={{
              fontFamily: nameFont || "'Cormorant Garamond', Georgia, serif",
              fontSize: `${nameSize * s}px`,
              fontWeight: preset.nameWeight,
              color: nameColor,
              lineHeight: 1.1,
              whiteSpace: 'nowrap'
            }}
          >
            {participant.title && (
              <span
                style={{
                  color: titleColor,
                  fontStyle: 'italic',
                  fontWeight: preset.titleWeight,
                  marginRight: `${8 * s}px`
                }}
              >
                {participant.title}
              </span>
            )}
            <span>{participant.name ?? ''}</span>
          </div>
          {participant.centroOrPosition && (
            <div
              style={{
                fontFamily: centroFont || "'Cinzel', serif",
                fontSize: `${centroSize * s}px`,
                fontWeight: 600,
                letterSpacing: '0.18em',
                textTransform: 'uppercase',
                color: centroColor,
                marginTop: `${5 * s}px`,
                paddingTop: `${5 * s}px`,
                borderTop: '1px solid rgba(212, 175, 55, 0.25)',
                whiteSpace: 'nowrap'
              }}
            >
              {participant.centroOrPosition}
            </div>
          )}
        </div>
      </div>
    );
  }

  if (style === 'youthContemporary') {
    const pillBg =
      accent && accent !== '#f43f5e' ? accent : 'linear-gradient(90deg, #f43f5e 0%, #f97316 100%)';
    return (
      <div
        key={`${participant.name ?? ''}-${participant.title ?? ''}-${animKey}-youthContemporary`}
        style={{
          ...(fullBox
            ? { width: 'max-content', display: 'inline-flex' }
            : { position: 'absolute', bottom: '8%', left: '5%', maxWidth: '88%', display: 'inline-flex' }),
          flexDirection: 'column',
          alignItems: 'flex-start',
          fontFamily: overrides?.fontFamily || "'Montserrat', sans-serif"
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            background: boxBgOverride ?? preset.boxBg,
            padding: preset.boxPadding(s),
            borderRadius: preset.boxRadius(s),
            position: 'relative',
            overflow: 'hidden',
            boxShadow: preset.boxShadow(s),
            animation: resolveAnim('lt03-main', 'cubic-bezier(0.16, 1, 0.3, 1)')
          }}
        >
          <div
            style={{
              width: `${Math.max(3, preset.barWidth * s)}px`,
              height: `${36 * s}px`,
              background: preset.barBg(accent),
              transform: 'skewX(-18deg)',
              marginRight: `${16 * s}px`,
              borderRadius: preset.barRadius(s),
              flexShrink: 0,
              animation: resolveAnim('lt03-slash', 'cubic-bezier(0.16, 1, 0.3, 1)')
            }}
          />
          {participant.title && (
            <span
              style={{
                fontSize: `${titleSize * s}px`,
              ...(titleFont ? { fontFamily: titleFont } : {}),
                fontWeight: preset.titleWeight,
                textTransform: 'uppercase',
                color: titleColor,
                marginRight: `${8 * s}px`,
                letterSpacing: preset.titleTracking,
                whiteSpace: 'nowrap'
              }}
            >
              {participant.title}
            </span>
          )}
          <span
            style={{
              fontSize: `${nameSize * s}px`,
              ...(nameFont ? { fontFamily: nameFont } : {}),
              fontWeight: preset.nameWeight,
              textTransform: 'uppercase',
              color: nameColor,
              letterSpacing: '-0.01em',
              whiteSpace: 'nowrap'
            }}
          >
            {participant.name ?? ''}
          </span>
        </div>
        {participant.centroOrPosition && (
          <div
            style={{
              marginTop: `${-5 * s}px`,
              marginLeft: `${28 * s}px`,
              background: centroBgOverride ?? pillBg,
              color: centroColor,
              fontSize: `${centroSize * s}px`,
              ...(centroFont ? { fontFamily: centroFont } : {}),
              fontWeight: 800,
              textTransform: 'uppercase',
              letterSpacing: '0.12em',
              padding: `${5 * s}px ${16 * s}px`,
              borderRadius: `${4 * s}px`,
              boxShadow: `0 ${6 * s}px ${16 * s}px rgba(244, 63, 94, 0.4)`,
              whiteSpace: 'nowrap',
              animation: resolveAnim('lt03-badge', 'cubic-bezier(0.16, 1, 0.3, 1)')
            }}
          >
            {participant.centroOrPosition}
          </div>
        )}
      </div>
    );
  }

  if (style === 'sundayBroadcastPro') {
    const badgeBg =
      accent && accent !== '#d97706' ? accent : 'linear-gradient(135deg, #d97706 0%, #b45309 100%)';
    return (
      <div
        key={`${participant.name ?? ''}-${participant.title ?? ''}-${animKey}-sundayBroadcastPro`}
        style={{
          ...(fullBox
            ? { width: 'max-content', display: 'inline-flex' }
            : { position: 'absolute', bottom: '8%', left: '5%', maxWidth: '88%', display: 'inline-flex' }),
          flexDirection: 'column',
          alignItems: 'flex-start',
          fontFamily: overrides?.fontFamily || "'Inter', sans-serif"
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'stretch',
            background: boxBgOverride ?? preset.boxBg,
            borderRadius: preset.boxRadius(s),
            overflow: 'hidden',
            boxShadow: preset.boxShadow(s),
            zIndex: 2,
            animation: resolveAnim('lt05-tier1', 'cubic-bezier(0.2, 0.9, 0.3, 1)')
          }}
        >
          {participant.title && (
            <div
              style={{
                background: titleBgOverride ?? badgeBg,
                color: titleColor,
                fontSize: `${titleSize * s}px`,
              ...(titleFont ? { fontFamily: titleFont } : {}),
                fontWeight: preset.titleWeight,
                textTransform: 'uppercase',
                letterSpacing: preset.titleTracking,
                padding: `${12 * s}px ${16 * s}px`,
                display: 'flex',
                alignItems: 'center',
                whiteSpace: 'nowrap'
              }}
            >
              {participant.title}
            </div>
          )}
          <div
            style={{
              color: nameColor,
              fontSize: `${nameSize * s}px`,
              ...(nameFont ? { fontFamily: nameFont } : {}),
              fontWeight: preset.nameWeight,
              padding: preset.boxPadding(s),
              letterSpacing: '-0.02em',
              display: 'flex',
              alignItems: 'center',
              whiteSpace: 'nowrap'
            }}
          >
            {participant.name ?? ''}
          </div>
        </div>
        {participant.centroOrPosition && (
          <div style={{ overflow: 'hidden' }}>
            <div
              style={{
                background: centroBgOverride ?? '#0f172a',
                color: centroColor,
                fontSize: `${centroSize * s}px`,
              ...(centroFont ? { fontFamily: centroFont } : {}),
                fontWeight: 600,
                textTransform: 'uppercase',
                letterSpacing: '0.14em',
                padding: `${6 * s}px ${20 * s}px`,
                borderLeft: `${Math.max(2, preset.barWidth * s)}px solid ${accent || '#d97706'}`,
                borderRadius: `0 0 ${4 * s}px ${4 * s}px`,
                whiteSpace: 'nowrap',
                animation: resolveAnim('lt05-tier2', 'cubic-bezier(0.2, 0.9, 0.3, 1)')
              }}
            >
              {participant.centroOrPosition}
            </div>
          </div>
        )}
      </div>
    );
  }

  if (style === 'conferenceKeynote') {
    return (
      <div
        key={`${participant.name ?? ''}-${participant.title ?? ''}-${animKey}-conferenceKeynote`}
        style={{
          ...(fullBox
            ? { width: 'max-content', display: 'inline-flex' }
            : { position: 'absolute', bottom: '8%', left: '5%', maxWidth: '88%', display: 'inline-flex' }),
          flexDirection: 'column',
          background: boxBgOverride ?? preset.boxBg,
          borderLeft: `${Math.max(2, preset.barWidth * s)}px solid ${accent || '#ea580c'}`,
          borderTop: '1px solid rgba(251, 146, 60, 0.35)',
          borderBottom: '1px solid rgba(251, 146, 60, 0.25)',
          padding: preset.boxPadding(s),
          clipPath: 'polygon(0 0, 100% 0, 96% 100%, 0% 100%)',
          boxShadow: preset.boxShadow(s),
          fontFamily: overrides?.fontFamily || "'Montserrat', sans-serif",
          animation: resolveAnim('lt10-plate', 'cubic-bezier(0.19, 1, 0.22, 1)')
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'baseline',
            gap: `${10 * s}px`,
            animation: resolveAnim('lt10-text', 'cubic-bezier(0.19, 1, 0.22, 1)')
          }}
        >
          {participant.title && (
            <span
              style={{
                fontSize: `${titleSize * s}px`,
              ...(titleFont ? { fontFamily: titleFont } : {}),
                fontWeight: preset.titleWeight,
                textTransform: 'uppercase',
                letterSpacing: preset.titleTracking,
                color: titleColor,
                whiteSpace: 'nowrap'
              }}
            >
              {participant.title}
            </span>
          )}
          <span
            style={{
              fontSize: `${nameSize * s}px`,
              ...(nameFont ? { fontFamily: nameFont } : {}),
              fontWeight: preset.nameWeight,
              color: nameColor,
              letterSpacing: '-0.01em',
              whiteSpace: 'nowrap'
            }}
          >
            {participant.name ?? ''}
          </span>
        </div>
        {participant.centroOrPosition && (
          <div
            style={{
              fontSize: `${centroSize * s}px`,
              ...(centroFont ? { fontFamily: centroFont } : {}),
              fontWeight: 700,
              textTransform: 'uppercase',
              letterSpacing: '0.16em',
              color: centroColor,
              marginTop: `${4 * s}px`,
              whiteSpace: 'nowrap',
              animation: resolveAnim('lt10-text', 'cubic-bezier(0.19, 1, 0.22, 1)')
            }}
          >
            {participant.centroOrPosition}
          </div>
        )}
      </div>
    );
  }

  if (style === 'classicSanctuaryGold') {
    const crossColor = accent || '#b68328';
    return (
      <div
        key={`${participant.name ?? ''}-${participant.title ?? ''}-${animKey}-classicSanctuaryGold`}
        style={{
          ...(fullBox
            ? { width: 'max-content', display: 'inline-flex', position: 'relative' }
            : { position: 'absolute', bottom: '8%', left: '5%', maxWidth: '88%', display: 'inline-flex' }),
          alignItems: 'stretch',
          fontFamily: overrides?.fontFamily || "'Plus Jakarta Sans', sans-serif",
          filter: preset.boxShadow(s),
          animation: resolveAnim('ltCsgContainer')
        }}
      >
        <div
          style={{
            width: `${Math.max(2, preset.barWidth * s)}px`,
            background: preset.barBg(accent),
            borderRadius: preset.barRadius(s),
            transformOrigin: 'bottom',
            flexShrink: 0,
            animation: resolveAnim('ltCsgBar')
          }}
        />
        <div
          style={{
            position: 'relative',
            background: boxBgOverride ?? preset.boxBg,
            color: '#1f1a14',
            padding: preset.boxPadding(s),
            borderRadius: preset.boxRadius(s),
            border: borderColOverride ? `1px solid ${borderColOverride}` : preset.boxBorder,
            borderLeft: 'none',
            overflow: 'hidden',
            animation: resolveAnim('ltCsgCard')
          }}
        >
          <div
            aria-hidden="true"
            style={{
              position: 'absolute',
              inset: 0,
              background:
                'linear-gradient(110deg, transparent 35%, rgba(255,255,255,0.75) 50%, transparent 65%)',
              transform: 'translateX(-120%)',
              pointerEvents: 'none',
              animation: resolveAnim('ltCsgSheen', 'ease-in-out')
            }}
          />
          {participant.title && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: `${8 * s}px`,
                marginBottom: `${3 * s}px`,
                animation: resolveAnim('ltCsgTextIn')
              }}
            >
              {renderWidgetIcon(overrides?.widgetIcon ?? 'cross', s, crossColor)}
              <span
                style={{
                  fontSize: `${titleSize * s}px`,
              ...(titleFont ? { fontFamily: titleFont } : {}),
                  fontWeight: preset.titleWeight,
                  letterSpacing: preset.titleTracking,
                  textTransform: 'uppercase',
                  color: titleColor,
                  whiteSpace: 'nowrap'
                }}
              >
                {participant.title}
              </span>
            </div>
          )}
          <div
            style={{
              fontFamily: nameFont || "'Cormorant Garamond', Georgia, serif",
              fontSize: `${nameSize * s}px`,
              fontWeight: preset.nameWeight,
              lineHeight: 1.05,
              color: nameColor,
              whiteSpace: 'nowrap',
              animation: resolveAnim('ltCsgNameIn')
            }}
          >
            {participant.name ?? ''}
          </div>
          {participant.centroOrPosition && (
            <div
              style={{
                fontSize: `${centroSize * s}px`,
              ...(centroFont ? { fontFamily: centroFont } : {}),
                fontWeight: 500,
                color: centroColor,
                marginTop: `${3 * s}px`,
                whiteSpace: 'nowrap',
                animation: resolveAnim('ltCsgDesigIn')
              }}
            >
              {participant.centroOrPosition}
            </div>
          )}
        </div>
      </div>
    );
  }

  if (style === 'worshipDarkAmber') {
    const glowColor = accent || preset.accentColor;
    return (
      <div
        key={`${participant.name ?? ''}-${participant.title ?? ''}-${animKey}-worshipDarkAmber`}
        style={{
          ...(fullBox
            ? { width: 'max-content', display: 'inline-flex', position: 'relative' }
            : { position: 'absolute', bottom: '8%', left: '5%', maxWidth: '88%', display: 'inline-flex' }),
          flexDirection: 'column',
          padding: preset.boxPadding(s),
          borderRadius: preset.boxRadius(s),
          background: boxBgOverride ?? preset.boxBg,
          border: borderColOverride ? `1px solid ${borderColOverride}` : preset.boxBorder,
          boxShadow: preset.boxShadow(s),
          fontFamily: overrides?.fontFamily || "'Montserrat', sans-serif",
          overflow: 'hidden',
          animation: resolveAnim('ltWdaFrame')
        }}
      >
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            bottom: 0,
            width: `${Math.max(2, preset.barWidth * s)}px`,
            background: preset.barBg(accent),
            boxShadow: `0 0 ${16 * s}px ${glowColor}`,
            pointerEvents: 'none',
            animation: resolveAnim('ltWdaEdgePulse', 'ease-in-out')
          }}
        />
        {participant.title && (
          <span
            style={{
              display: 'inline-block',
              alignSelf: 'flex-start',
              fontSize: `${titleSize * s}px`,
              ...(titleFont ? { fontFamily: titleFont } : {}),
              fontWeight: preset.titleWeight,
              letterSpacing: preset.titleTracking,
              textTransform: 'uppercase',
              color: titleColor,
              background: titleBgOverride ?? 'rgba(245, 158, 11, 0.14)',
              border: '1px solid rgba(245, 158, 11, 0.32)',
              padding: `${2 * s}px ${9 * s}px`,
              borderRadius: '999px',
              marginBottom: `${6 * s}px`,
              whiteSpace: 'nowrap',
              animation: resolveAnim('ltWdaItem1')
            }}
          >
            {participant.title}
          </span>
        )}
        <div
          style={{
            fontSize: `${nameSize * s}px`,
              ...(nameFont ? { fontFamily: nameFont } : {}),
            fontWeight: preset.nameWeight,
            color: nameColor,
            lineHeight: 1.1,
            whiteSpace: 'nowrap',
            animation: resolveAnim('ltWdaItem2')
          }}
        >
          {participant.name ?? ''}
        </div>
        {participant.centroOrPosition && (
          <div
            style={{
              fontFamily: centroFont || "'Plus Jakarta Sans', sans-serif",
              fontSize: `${centroSize * s}px`,
              fontWeight: 500,
              color: centroColor,
              marginTop: `${4 * s}px`,
              whiteSpace: 'nowrap',
              animation: resolveAnim('ltWdaItem3')
            }}
          >
            {participant.centroOrPosition}
          </div>
        )}
      </div>
    );
  }

  if (style === 'scriptureEditorialSerif') {
    const ruleBg = preset.barBg(accent);
    const ruleHeight = `${Math.max(1, preset.barWidth * s)}px`;
    return (
      <div
        key={`${participant.name ?? ''}-${participant.title ?? ''}-${animKey}-scriptureEditorialSerif`}
        style={{
          ...(fullBox
            ? { width: 'max-content', display: 'inline-flex', position: 'relative' }
            : { position: 'absolute', bottom: '8%', left: '5%', maxWidth: '88%', display: 'inline-flex' }),
          flexDirection: 'column',
          padding: preset.boxPadding(s),
          background: boxBgOverride ?? preset.boxBg,
          backdropFilter: preset.backdropBlur,
          WebkitBackdropFilter: preset.backdropBlur,
          borderRadius: preset.boxRadius(s),
          boxShadow: preset.boxShadow(s),
          animation: resolveAnim('ltSesWrap', 'cubic-bezier(0.25, 1, 0.5, 1)')
        }}
      >
        <div
          style={{
            height: ruleHeight,
            background: ruleBg,
            marginBottom: `${9 * s}px`,
            transformOrigin: 'left',
            animation: resolveAnim('ltSesRule', 'cubic-bezier(0.25, 1, 0.5, 1)')
          }}
        />
        <div
          style={{
            display: 'flex',
            alignItems: 'baseline',
            gap: `${10 * s}px`,
            overflow: 'hidden'
          }}
        >
          {participant.title && (
            <span
              style={{
                fontFamily: titleFont || "'Cormorant Garamond', Georgia, serif",
                fontStyle: 'italic',
                fontSize: `${titleSize * s}px`,
                fontWeight: preset.titleWeight,
                color: titleColor,
                whiteSpace: 'nowrap',
                animation: resolveAnim('ltSesMaskUp')
              }}
            >
              {participant.title}
            </span>
          )}
          <span
            style={{
              fontFamily: nameFont || "'Cormorant Garamond', Georgia, serif",
              fontSize: `${nameSize * s}px`,
              fontWeight: preset.nameWeight,
              color: nameColor,
              lineHeight: 1,
              whiteSpace: 'nowrap',
              animation: resolveAnim('ltSesMaskUp')
            }}
          >
            {participant.name ?? ''}
          </span>
        </div>
        {participant.centroOrPosition && (
          <div
            style={{
              fontFamily: centroFont || "'Inter', sans-serif",
              fontSize: `${centroSize * s}px`,
              fontWeight: 500,
              letterSpacing: '0.14em',
              textTransform: 'uppercase',
              color: centroColor,
              marginTop: `${6 * s}px`,
              whiteSpace: 'nowrap',
              animation: resolveAnim('ltSesDesig', 'ease-out')
            }}
          >
            {participant.centroOrPosition}
          </div>
        )}
        <div
          style={{
            height: ruleHeight,
            background: ruleBg,
            marginTop: `${9 * s}px`,
            transformOrigin: 'left',
            animation: resolveAnim('ltSesRule', 'cubic-bezier(0.25, 1, 0.5, 1)')
          }}
        />
      </div>
    );
  }

  if (style === 'royalNavyBrass') {
    const bracketCol = accent || preset.accentColor;
    const bracketBorder = `${Math.max(1.5, preset.barWidth * s)}px`;
    return (
      <div
        key={`${participant.name ?? ''}-${participant.title ?? ''}-${animKey}-royalNavyBrass`}
        style={{
          ...(fullBox
            ? { width: 'max-content', display: 'inline-flex', position: 'relative' }
            : { position: 'absolute', bottom: '8%', left: '5%', maxWidth: '88%', display: 'inline-flex' }),
          flexDirection: 'column',
          padding: preset.boxPadding(s),
          background: boxBgOverride ?? preset.boxBg,
          borderRadius: preset.boxRadius(s),
          boxShadow: preset.boxShadow(s),
          fontFamily: overrides?.fontFamily || "'Plus Jakarta Sans', sans-serif",
          animation: resolveAnim('ltRnbBody')
        }}
      >
        <span
          aria-hidden="true"
          style={{
            position: 'absolute',
            top: `${6 * s}px`,
            left: `${6 * s}px`,
            width: `${18 * s}px`,
            height: `${18 * s}px`,
            borderColor: bracketCol,
            borderStyle: 'solid',
            borderWidth: `${bracketBorder} 0 0 ${bracketBorder}`,
            pointerEvents: 'none',
            animation: resolveAnim('ltRnbBracket')
          }}
        />
        <span
          aria-hidden="true"
          style={{
            position: 'absolute',
            bottom: `${6 * s}px`,
            right: `${6 * s}px`,
            width: `${18 * s}px`,
            height: `${18 * s}px`,
            borderColor: bracketCol,
            borderStyle: 'solid',
            borderWidth: `0 ${bracketBorder} ${bracketBorder} 0`,
            pointerEvents: 'none',
            animation: resolveAnim('ltRnbBracket')
          }}
        />
        {participant.title && (
          <div
            style={{
              fontSize: `${titleSize * s}px`,
              ...(titleFont ? { fontFamily: titleFont } : {}),
              fontWeight: preset.titleWeight,
              letterSpacing: preset.titleTracking,
              textTransform: 'uppercase',
              color: titleColor,
              marginBottom: `${2 * s}px`,
              whiteSpace: 'nowrap',
              animation: resolveAnim('ltRnbText', 'ease-out')
            }}
          >
            {participant.title}
          </div>
        )}
        <div
          style={{
            fontFamily: nameFont || "'Cinzel', Georgia, serif",
            fontSize: `${nameSize * s}px`,
            fontWeight: preset.nameWeight,
            color: nameColor,
            letterSpacing: '0.03em',
            lineHeight: 1.15,
            whiteSpace: 'nowrap',
            animation: resolveAnim('ltRnbText', 'ease-out')
          }}
        >
          {participant.name ?? ''}
        </div>
        {participant.centroOrPosition && (
          <div
            style={{
              fontSize: `${centroSize * s}px`,
              ...(centroFont ? { fontFamily: centroFont } : {}),
              fontWeight: 500,
              color: centroColor,
              marginTop: `${3 * s}px`,
              whiteSpace: 'nowrap',
              animation: resolveAnim('ltRnbText', 'ease-out')
            }}
          >
            {participant.centroOrPosition}
          </div>
        )}
      </div>
    );
  }

  if (style === 'morningGraceLight') {
    return (
      <div
        key={`${participant.name ?? ''}-${participant.title ?? ''}-${animKey}-morningGraceLight`}
        style={{
          ...(fullBox
            ? { width: 'max-content', display: 'inline-flex', position: 'relative' }
            : { position: 'absolute', bottom: '8%', left: '5%', maxWidth: '88%', display: 'inline-flex' }),
          alignItems: 'center',
          gap: `${15 * s}px`,
          padding: preset.boxPadding(s),
          background: boxBgOverride ?? preset.boxBg,
          borderRadius: preset.boxRadius(s),
          border: borderColOverride ? `1px solid ${borderColOverride}` : preset.boxBorder,
          boxShadow: preset.boxShadow(s),
          fontFamily: overrides?.fontFamily || "'Plus Jakarta Sans', sans-serif",
          animation: resolveAnim('ltMglFloat')
        }}
      >
        <div
          style={{
            width: `${Math.max(2, preset.barWidth * s)}px`,
            height: `${48 * s}px`,
            borderRadius: preset.barRadius(s),
            background: preset.barBg(accent),
            flexShrink: 0,
            animation: resolveAnim('ltMglBarGrow')
          }}
        />
        <div>
          {participant.title && (
            <div
              style={{
                fontSize: `${titleSize * s}px`,
              ...(titleFont ? { fontFamily: titleFont } : {}),
                fontWeight: preset.titleWeight,
                letterSpacing: preset.titleTracking,
                textTransform: 'uppercase',
                color: titleColor,
                marginBottom: `${1 * s}px`,
                whiteSpace: 'nowrap'
              }}
            >
              {participant.title}
            </div>
          )}
          <div
            style={{
              fontSize: `${nameSize * s}px`,
              ...(nameFont ? { fontFamily: nameFont } : {}),
              fontWeight: preset.nameWeight,
              color: nameColor,
              lineHeight: 1.15,
              letterSpacing: '-0.015em',
              whiteSpace: 'nowrap'
            }}
          >
            {participant.name ?? ''}
          </div>
          {participant.centroOrPosition && (
            <div
              style={{
                fontSize: `${centroSize * s}px`,
              ...(centroFont ? { fontFamily: centroFont } : {}),
                fontWeight: 500,
                color: centroColor,
                marginTop: `${2 * s}px`,
                whiteSpace: 'nowrap'
              }}
            >
              {participant.centroOrPosition}
            </div>
          )}
        </div>
      </div>
    );
  }

  if (style === 'broadcastConferenceClean') {
    const titleBoxBg = accent || preset.accentColor;
    return (
      <div
        key={`${participant.name ?? ''}-${participant.title ?? ''}-${animKey}-broadcastConferenceClean`}
        style={{
          ...(fullBox
            ? { width: 'max-content', display: 'inline-flex' }
            : { position: 'absolute', bottom: '8%', left: '5%', maxWidth: '88%', display: 'inline-flex' }),
          flexDirection: 'column',
          alignItems: 'flex-start',
          fontFamily: overrides?.fontFamily || "'Inter', sans-serif",
          filter: preset.boxShadow(s)
        }}
      >
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'stretch',
            overflow: 'hidden',
            borderRadius: preset.boxRadius(s),
            animation: resolveAnim('ltBccTopWipe', 'cubic-bezier(0.19, 1, 0.22, 1)')
          }}
        >
          {participant.title && (
            <div
              style={{
                background: titleBgOverride ?? titleBoxBg,
                color: titleColor,
                fontSize: `${titleSize * s}px`,
              ...(titleFont ? { fontFamily: titleFont } : {}),
                fontWeight: preset.titleWeight,
                letterSpacing: preset.titleTracking,
                textTransform: 'uppercase',
                padding: `${10 * s}px ${14 * s}px`,
                display: 'flex',
                alignItems: 'center',
                whiteSpace: 'nowrap'
              }}
            >
              {participant.title}
            </div>
          )}
          <div
            style={{
              background: boxBgOverride ?? preset.boxBg,
              color: nameColor,
              fontSize: `${nameSize * s}px`,
              ...(nameFont ? { fontFamily: nameFont } : {}),
              fontWeight: preset.nameWeight,
              letterSpacing: '-0.02em',
              padding: preset.boxPadding(s),
              display: 'flex',
              alignItems: 'center',
              whiteSpace: 'nowrap'
            }}
          >
            {participant.name ?? ''}
          </div>
        </div>
        {participant.centroOrPosition && (
          <div
            style={{
              background: centroBgOverride ?? '#0f172a',
              color: centroColor,
              fontSize: `${centroSize * s}px`,
              ...(centroFont ? { fontFamily: centroFont } : {}),
              fontWeight: 500,
              padding: `${6 * s}px ${18 * s}px`,
              borderRadius: `0 0 ${5 * s}px ${5 * s}px`,
              borderLeft: `${Math.max(2, preset.barWidth * s)}px solid ${preset.barBg(accent)}`,
              whiteSpace: 'nowrap',
              animation: resolveAnim('ltBccBottomWipe', 'cubic-bezier(0.19, 1, 0.22, 1)')
            }}
          >
            {participant.centroOrPosition}
          </div>
        )}
      </div>
    );
  }

  if (style === 'contemporaryYouthMinistry') {
    const hasCustomTitleColor = Boolean(overrides?.widgetTitleColor);
    return (
      <div
        key={`${participant.name ?? ''}-${participant.title ?? ''}-${animKey}-contemporaryYouthMinistry`}
        style={{
          ...(fullBox
            ? { width: 'max-content', display: 'inline-flex', position: 'relative' }
            : { position: 'absolute', bottom: '8%', left: '5%', maxWidth: '88%', display: 'inline-flex' }),
          alignItems: 'center',
          padding: preset.boxPadding(s),
          background: boxBgOverride ?? preset.boxBg,
          borderRadius: preset.boxRadius(s),
          border: borderColOverride ? `1px solid ${borderColOverride}` : preset.boxBorder,
          boxShadow: preset.boxShadow(s),
          fontFamily: overrides?.fontFamily || "'Montserrat', sans-serif",
          overflow: 'hidden',
          animation: resolveAnim('ltCymKinetic', 'cubic-bezier(0.16, 1, 0.3, 1)')
        }}
      >
        <div
          style={{
            width: `${Math.max(2, preset.barWidth * s)}px`,
            height: `${52 * s}px`,
            borderRadius: preset.barRadius(s),
            background: preset.barBg(accent),
            transform: 'skewX(-12deg)',
            marginRight: `${18 * s}px`,
            boxShadow: `0 0 ${18 * s}px rgba(244, 63, 94, 0.55)`,
            flexShrink: 0,
            animation: resolveAnim('ltCymSlash', 'cubic-bezier(0.16, 1, 0.3, 1)')
          }}
        />
        <div>
          {participant.title && (
            <div
              style={{
                fontSize: `${titleSize * s}px`,
              ...(titleFont ? { fontFamily: titleFont } : {}),
                fontWeight: preset.titleWeight,
                letterSpacing: preset.titleTracking,
                textTransform: 'uppercase',
                whiteSpace: 'nowrap',
                ...(hasCustomTitleColor
                  ? { color: titleColor }
                  : {
                      background: 'linear-gradient(90deg, #fda4af, #d8b4fe)',
                      WebkitBackgroundClip: 'text',
                      WebkitTextFillColor: 'transparent'
                    })
              }}
            >
              {participant.title}
            </div>
          )}
          <div
            style={{
              fontSize: `${nameSize * s}px`,
              ...(nameFont ? { fontFamily: nameFont } : {}),
              fontWeight: preset.nameWeight,
              textTransform: 'uppercase',
              letterSpacing: '0.02em',
              color: nameColor,
              lineHeight: 1.12,
              marginTop: `${1 * s}px`,
              whiteSpace: 'nowrap'
            }}
          >
            {participant.name ?? ''}
          </div>
          {participant.centroOrPosition && (
            <div
              style={{
                fontFamily: centroFont || "'Plus Jakarta Sans', sans-serif",
                fontSize: `${centroSize * s}px`,
                fontWeight: 500,
                color: centroColor,
                marginTop: `${3 * s}px`,
                whiteSpace: 'nowrap'
              }}
            >
              {participant.centroOrPosition}
            </div>
          )}
        </div>
      </div>
    );
  }

  if (style === 'cathedralStoneCopper') {
    return (
      <div
        key={`${participant.name ?? ''}-${participant.title ?? ''}-${animKey}-cathedralStoneCopper`}
        style={{
          ...(fullBox
            ? { width: 'max-content', display: 'inline-flex', position: 'relative' }
            : { position: 'absolute', bottom: '8%', left: '5%', maxWidth: '88%', display: 'inline-flex' }),
          alignItems: 'stretch',
          borderRadius: preset.boxRadius(s),
          overflow: 'hidden',
          boxShadow: preset.boxShadow(s),
          fontFamily: overrides?.fontFamily || "'Plus Jakarta Sans', sans-serif",
          animation: resolveAnim('ltCscStone')
        }}
      >
        <div
          style={{
            width: `${Math.max(3, preset.barWidth * s)}px`,
            background: preset.barBg(accent),
            borderRight: '1px solid rgba(255, 255, 255, 0.18)',
            flexShrink: 0
          }}
        />
        <div
          style={{
            background: boxBgOverride ?? preset.boxBg,
            padding: preset.boxPadding(s),
            border: borderColOverride ? `1px solid ${borderColOverride}` : preset.boxBorder,
            borderLeft: 'none'
          }}
        >
          {participant.title && (
            <div
              style={{
                fontSize: `${titleSize * s}px`,
              ...(titleFont ? { fontFamily: titleFont } : {}),
                fontWeight: preset.titleWeight,
                letterSpacing: preset.titleTracking,
                textTransform: 'uppercase',
                color: titleColor,
                whiteSpace: 'nowrap'
              }}
            >
              {participant.title}
            </div>
          )}
          <div
            style={{
              fontFamily: nameFont || "'Cormorant Garamond', Georgia, serif",
              fontSize: `${nameSize * s}px`,
              fontWeight: preset.nameWeight,
              color: nameColor,
              lineHeight: 1.08,
              marginTop: `${1 * s}px`,
              whiteSpace: 'nowrap'
            }}
          >
            {participant.name ?? ''}
          </div>
          {participant.centroOrPosition && (
            <div
              style={{
                fontSize: `${centroSize * s}px`,
              ...(centroFont ? { fontFamily: centroFont } : {}),
                fontWeight: 400,
                color: centroColor,
                marginTop: `${3 * s}px`,
                whiteSpace: 'nowrap'
              }}
            >
              {participant.centroOrPosition}
            </div>
          )}
        </div>
      </div>
    );
  }

  if (style === 'centeredBenedictionBanner') {
    const wingCol = accent || preset.accentColor;
    const wingHeight = `${Math.max(1, preset.barWidth * s)}px`;
    return (
      <div
        key={`${participant.name ?? ''}-${participant.title ?? ''}-${animKey}-centeredBenedictionBanner`}
        style={{
          ...(fullBox
            ? { width: 'max-content', display: 'inline-flex', position: 'relative' }
            : { position: 'absolute', bottom: '8%', left: '5%', maxWidth: '88%', display: 'inline-flex' }),
          flexDirection: 'column',
          alignItems: 'center',
          textAlign: 'center',
          padding: preset.boxPadding(s),
          borderRadius: preset.boxRadius(s),
          background: boxBgOverride ?? preset.boxBg,
          backdropFilter: preset.backdropBlur,
          WebkitBackdropFilter: preset.backdropBlur,
          border: borderColOverride ? `1px solid ${borderColOverride}` : preset.boxBorder,
          boxShadow: preset.boxShadow(s),
          animation: resolveAnim('ltCbbCenter')
        }}
      >
        {participant.title && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: `${12 * s}px`,
              marginBottom: `${4 * s}px`
            }}
          >
            <span
              style={{
                width: `${38 * s}px`,
                height: wingHeight,
                background: `linear-gradient(90deg, transparent, ${wingCol})`,
                animation: resolveAnim('ltCbbWings')
              }}
            />
            <span
              style={{
                fontFamily: titleFont || "'Plus Jakarta Sans', sans-serif",
                fontSize: `${titleSize * s}px`,
                fontWeight: preset.titleWeight,
                letterSpacing: preset.titleTracking,
                textTransform: 'uppercase',
                color: titleColor,
                whiteSpace: 'nowrap'
              }}
            >
              {participant.title}
            </span>
            <span
              style={{
                width: `${38 * s}px`,
                height: wingHeight,
                background: `linear-gradient(90deg, ${wingCol}, transparent)`,
                animation: resolveAnim('ltCbbWings')
              }}
            />
          </div>
        )}
        <div
          style={{
            fontFamily: nameFont || "'Cinzel', Georgia, serif",
            fontSize: `${nameSize * s}px`,
            fontWeight: preset.nameWeight,
            color: nameColor,
            letterSpacing: '0.04em',
            lineHeight: 1.15,
            whiteSpace: 'nowrap'
          }}
        >
          {participant.name ?? ''}
        </div>
        {participant.centroOrPosition && (
          <div
            style={{
              fontFamily: centroFont || "'Plus Jakarta Sans', sans-serif",
              fontSize: `${centroSize * s}px`,
              fontWeight: 500,
              color: centroColor,
              marginTop: `${3 * s}px`,
              whiteSpace: 'nowrap'
            }}
          >
            {participant.centroOrPosition}
          </div>
        )}
      </div>
    );
  }

  if (style === 'cathedralGoldNavy') {
    const dividerBg =
      accent && accent !== '#d4af37'
        ? accent
        : 'linear-gradient(90deg, #d4af37 0%, rgba(212, 175, 55, 0.15) 100%)';
    return (
      <div
        key={`${participant.name ?? ''}-${participant.title ?? ''}-${animKey}-cathedralGoldNavy`}
        style={{
          ...(fullBox
            ? { width: 'max-content', display: 'inline-flex', position: 'relative' }
            : { position: 'absolute', bottom: '8%', left: '5%', maxWidth: '88%', display: 'inline-flex' }),
          flexDirection: 'column',
          background: boxBgOverride ?? preset.boxBg,
          border: borderColOverride ? `1px solid ${borderColOverride}` : preset.boxBorder,
          boxShadow: preset.boxShadow(s),
          padding: preset.boxPadding(s),
          borderRadius: preset.boxRadius(s),
          overflow: 'hidden',
          animation: resolveAnim('ltClipRevealRight', 'cubic-bezier(0.25, 1, 0.5, 1)')
        }}
      >
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            bottom: 0,
            width: `${Math.max(2, preset.barWidth * s)}px`,
            background: preset.barBg(accent),
            pointerEvents: 'none'
          }}
        />
        <div
          style={{
            display: 'flex',
            alignItems: 'baseline',
            gap: `${10 * s}px`,
            animation: resolveAnim('ltTextStagger1', 'ease-out')
          }}
        >
          {participant.title && (
            <span
              style={{
                fontFamily: titleFont || "'Cinzel', serif",
                fontSize: `${titleSize * s}px`,
                fontWeight: preset.titleWeight,
                color: titleColor,
                letterSpacing: preset.titleTracking,
                whiteSpace: 'nowrap'
              }}
            >
              {participant.title}
            </span>
          )}
          <span
            style={{
              fontFamily: nameFont || "'Cormorant Garamond', serif",
              fontSize: `${nameSize * s}px`,
              fontWeight: preset.nameWeight,
              color: nameColor,
              lineHeight: 1.05,
              whiteSpace: 'nowrap'
            }}
          >
            {participant.name ?? ''}
          </span>
        </div>
        <div
          style={{
            height: `${Math.max(1, 1.5 * s)}px`,
            width: '100%',
            margin: `${8 * s}px 0 ${7 * s}px 0`,
            background: dividerBg,
            transformOrigin: 'left',
            animation: resolveAnim('ltGrowBarHorizontal', 'ease-out')
          }}
        />
        {participant.centroOrPosition && (
          <div
            style={{
              fontFamily: centroFont || "'Inter', sans-serif",
              fontSize: `${centroSize * s}px`,
              fontWeight: 600,
              textTransform: 'uppercase',
              letterSpacing: '0.14em',
              color: centroColor,
              whiteSpace: 'nowrap',
              animation: resolveAnim('ltTextStagger2', 'ease-out')
            }}
          >
            {participant.centroOrPosition}
          </div>
        )}
      </div>
    );
  }

  if (style === 'contemporaryWorship') {
    const orangeAccent = accent || preset.accentColor;
    return (
      <div
        key={`${participant.name ?? ''}-${participant.title ?? ''}-${animKey}-contemporaryWorship`}
        style={{
          ...(fullBox
            ? { width: 'max-content', display: 'inline-flex' }
            : { position: 'absolute', bottom: '8%', left: '5%', maxWidth: '88%', display: 'inline-flex' }),
          flexDirection: 'column',
          alignItems: 'flex-start',
          fontFamily: overrides?.fontFamily || "'Montserrat', sans-serif"
        }}
      >
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'stretch',
            boxShadow: preset.boxShadow(s),
            animation: resolveAnim('ltSlideRightFade', 'cubic-bezier(0.19, 1, 0.22, 1)')
          }}
        >
          {participant.title && (
            <span
              style={{
                background: titleBgOverride ?? orangeAccent,
                color: titleColor,
                fontSize: `${titleSize * s}px`,
              ...(titleFont ? { fontFamily: titleFont } : {}),
                fontWeight: preset.titleWeight,
                textTransform: 'uppercase',
                letterSpacing: preset.titleTracking,
                padding: `0 ${18 * s}px`,
                display: 'flex',
                alignItems: 'center',
                borderRadius: `${8 * s}px 0 0 0`,
                whiteSpace: 'nowrap'
              }}
            >
              {participant.title}
            </span>
          )}
          <span
            style={{
              background: boxBgOverride ?? preset.boxBg,
              color: nameColor,
              fontSize: `${nameSize * s}px`,
              ...(nameFont ? { fontFamily: nameFont } : {}),
              fontWeight: preset.nameWeight,
              textTransform: 'uppercase',
              letterSpacing: '0.03em',
              padding: preset.boxPadding(s),
              borderRadius: participant.title ? preset.boxRadius(s) : `${8 * s}px`,
              lineHeight: 1.1,
              whiteSpace: 'nowrap'
            }}
          >
            {participant.name ?? ''}
          </span>
        </div>
        {participant.centroOrPosition && (
          <div
            style={{
              background: centroBgOverride ?? '#27272a',
              color: centroColor,
              fontSize: `${centroSize * s}px`,
              ...(centroFont ? { fontFamily: centroFont } : {}),
              fontWeight: 700,
              textTransform: 'uppercase',
              letterSpacing: '0.14em',
              padding: `${8 * s}px ${22 * s}px`,
              borderRadius: `0 0 ${8 * s}px ${8 * s}px`,
              borderTop: `${Math.max(1.5, preset.barWidth * s)}px solid ${orangeAccent}`,
              boxShadow: `0 ${10 * s}px ${22 * s}px rgba(0,0,0,0.32)`,
              whiteSpace: 'nowrap',
              animation: resolveAnim('ltTextStagger2', 'cubic-bezier(0.19, 1, 0.22, 1)')
            }}
          >
            {participant.centroOrPosition}
          </div>
        )}
      </div>
    );
  }

  if (style === 'morningLight') {
    return (
      <div
        key={`${participant.name ?? ''}-${participant.title ?? ''}-${animKey}-morningLight`}
        style={{
          ...(fullBox
            ? { width: 'max-content', display: 'inline-flex' }
            : { position: 'absolute', bottom: '8%', left: '5%', maxWidth: '88%', display: 'inline-flex' }),
          alignItems: 'center',
          gap: `${20 * s}px`,
          padding: preset.boxPadding(s),
          background: boxBgOverride ?? preset.boxBg,
          borderRadius: preset.boxRadius(s),
          animation: resolveAnim('ltSlideRightFade')
        }}
      >
        <div
          style={{
            width: `${Math.max(2, preset.barWidth * s)}px`,
            height: `${68 * s}px`,
            background: preset.barBg(accent),
            boxShadow: `0 0 ${14 * s}px rgba(253, 230, 138, 0.9)`,
            borderRadius: '99px',
            transformOrigin: 'center',
            flexShrink: 0,
            animation: resolveAnim('ltGrowBarVertical', 'ease-in-out')
          }}
        />
        <div>
          <div
            style={{
              display: 'flex',
              alignItems: 'baseline',
              gap: `${10 * s}px`,
              animation: resolveAnim('ltTextStagger1', 'ease-out')
            }}
          >
            {participant.title && (
              <span
                style={{
                  fontFamily: titleFont || "'Playfair Display', serif",
                  fontStyle: 'italic',
                  fontSize: `${titleSize * s}px`,
                  fontWeight: preset.titleWeight,
                  color: titleColor,
                  whiteSpace: 'nowrap'
                }}
              >
                {participant.title}
              </span>
            )}
            <span
              style={{
                fontFamily: nameFont || "'Playfair Display', serif",
                fontSize: `${nameSize * s}px`,
                fontWeight: preset.nameWeight,
                color: nameColor,
                lineHeight: 1.1,
                textShadow: `0 ${2 * s}px ${12 * s}px rgba(0,0,0,0.5)`,
                whiteSpace: 'nowrap'
              }}
            >
              {participant.name ?? ''}
            </span>
          </div>
          {participant.centroOrPosition && (
            <div
              style={{
                marginTop: `${5 * s}px`,
                fontFamily: centroFont || "'Inter', sans-serif",
                fontSize: `${centroSize * s}px`,
                fontWeight: 600,
                textTransform: 'uppercase',
                letterSpacing: '0.16em',
                color: centroColor,
                whiteSpace: 'nowrap',
                animation: resolveAnim('ltTextStagger2', 'ease-out')
              }}
            >
              {participant.centroOrPosition}
            </div>
          )}
        </div>
      </div>
    );
  }

  if (style === 'broadcastConference') {
    const blueBadgeBg = accent || preset.accentColor;
    return (
      <div
        key={`${participant.name ?? ''}-${participant.title ?? ''}-${animKey}-broadcastConference`}
        style={{
          ...(fullBox
            ? { width: 'max-content', display: 'inline-flex' }
            : { position: 'absolute', bottom: '8%', left: '5%', maxWidth: '88%', display: 'inline-flex' }),
          flexDirection: 'column',
          alignItems: 'flex-start',
          fontFamily: overrides?.fontFamily || "'Plus Jakarta Sans', sans-serif"
        }}
      >
        {participant.title && (
          <div
            style={{
              background: titleBgOverride ?? blueBadgeBg,
              color: titleColor,
              fontSize: `${titleSize * s}px`,
              ...(titleFont ? { fontFamily: titleFont } : {}),
              fontWeight: preset.titleWeight,
              textTransform: 'uppercase',
              letterSpacing: preset.titleTracking,
              padding: `${5 * s}px ${18 * s}px`,
              borderRadius: `${6 * s}px ${6 * s}px 0 0`,
              marginLeft: `${16 * s}px`,
              boxShadow: `0 ${4 * s}px ${14 * s}px rgba(37, 99, 235, 0.45)`,
              whiteSpace: 'nowrap',
              animation: resolveAnim('ltTextStagger1')
            }}
          >
            {participant.title}
          </div>
        )}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            background: boxBgOverride ?? preset.boxBg,
            borderRadius: preset.boxRadius(s),
            overflow: 'hidden',
            boxShadow: preset.boxShadow(s),
            animation: resolveAnim('ltClipRevealRight')
          }}
        >
          <div
            style={{
              width: `${Math.max(3, preset.barWidth * s)}px`,
              alignSelf: 'stretch',
              background: preset.barBg(accent),
              flexShrink: 0
            }}
          />
          <div style={{ padding: preset.boxPadding(s) }}>
            <div
              style={{
                fontSize: `${nameSize * s}px`,
              ...(nameFont ? { fontFamily: nameFont } : {}),
                fontWeight: preset.nameWeight,
                color: nameColor,
                lineHeight: 1.15,
                letterSpacing: '-0.02em',
                whiteSpace: 'nowrap'
              }}
            >
              {participant.name ?? ''}
            </div>
            {participant.centroOrPosition && (
              <div
                style={{
                  fontSize: `${centroSize * s}px`,
              ...(centroFont ? { fontFamily: centroFont } : {}),
                  fontWeight: 700,
                  color: centroColor,
                  marginTop: `${3 * s}px`,
                  whiteSpace: 'nowrap',
                  animation: resolveAnim('ltTextStagger2')
                }}
              >
                {participant.centroOrPosition}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (style === 'classicHymnHeritage') {
    return (
      <div
        key={`${participant.name ?? ''}-${participant.title ?? ''}-${animKey}-classicHymnHeritage`}
        style={{
          ...(fullBox
            ? { width: 'max-content', display: 'inline-flex' }
            : { position: 'absolute', bottom: '8%', left: '5%', maxWidth: '88%', display: 'inline-flex' }),
          flexDirection: 'column',
          alignItems: 'flex-start',
          filter: preset.boxShadow(s)
        }}
      >
        <div
          style={{
            background: boxBgOverride ?? preset.boxBg,
            borderLeft: `${Math.max(2, preset.barWidth * s)}px solid ${accent || '#f59e0b'}`,
            padding: preset.boxPadding(s),
            borderRadius: preset.boxRadius(s),
            display: 'flex',
            alignItems: 'baseline',
            gap: `${12 * s}px`,
            animation: resolveAnim('ltClipRevealRight')
          }}
        >
          {participant.title && (
            <span
              style={{
                fontFamily: titleFont || "'Cormorant Garamond', serif",
                fontStyle: 'italic',
                fontSize: `${titleSize * s}px`,
                fontWeight: preset.titleWeight,
                color: titleColor,
                whiteSpace: 'nowrap'
              }}
            >
              {participant.title}
            </span>
          )}
          <span
            style={{
              fontFamily: nameFont || "'Cinzel', serif",
              fontSize: `${nameSize * s}px`,
              fontWeight: preset.nameWeight,
              color: nameColor,
              letterSpacing: '0.03em',
              lineHeight: 1.1,
              whiteSpace: 'nowrap'
            }}
          >
            {participant.name ?? ''}
          </span>
        </div>
        {participant.centroOrPosition && (
          <div
            style={{
              background: centroBgOverride ?? '#fef3c7',
              color: centroColor,
              fontFamily: centroFont || "'Inter', sans-serif",
              fontSize: `${centroSize * s}px`,
              fontWeight: 700,
              textTransform: 'uppercase',
              letterSpacing: '0.13em',
              padding: `${7 * s}px ${26 * s}px`,
              borderRadius: `0 0 ${8 * s}px ${8 * s}px`,
              marginLeft: `${5 * s}px`,
              whiteSpace: 'nowrap',
              animation: resolveAnim('ltTextStagger2')
            }}
          >
            {participant.centroOrPosition}
          </div>
        )}
      </div>
    );
  }

  if (style === 'ultraCleanMinimalist') {
    return (
      <div
        key={`${participant.name ?? ''}-${participant.title ?? ''}-${animKey}-ultraCleanMinimalist`}
        style={{
          ...(fullBox
            ? { width: 'max-content', display: 'inline-flex' }
            : { position: 'absolute', bottom: '8%', left: '5%', maxWidth: '88%', display: 'inline-flex' }),
          flexDirection: 'column',
          padding: preset.boxPadding(s),
          fontFamily: overrides?.fontFamily || "'Plus Jakarta Sans', sans-serif"
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'baseline',
            gap: `${12 * s}px`,
            textShadow: `0 ${3 * s}px ${16 * s}px rgba(0,0,0,0.7), 0 ${1 * s}px ${4 * s}px rgba(0,0,0,0.85)`,
            animation: resolveAnim('ltTextStagger1')
          }}
        >
          {participant.title && (
            <span
              style={{
                fontSize: `${titleSize * s}px`,
              ...(titleFont ? { fontFamily: titleFont } : {}),
                fontWeight: preset.titleWeight,
                textTransform: 'uppercase',
                letterSpacing: preset.titleTracking,
                color: titleColor,
                whiteSpace: 'nowrap'
              }}
            >
              {participant.title}
            </span>
          )}
          <span
            style={{
              fontSize: `${nameSize * s}px`,
              ...(nameFont ? { fontFamily: nameFont } : {}),
              fontWeight: preset.nameWeight,
              color: nameColor,
              letterSpacing: '-0.02em',
              lineHeight: 1.1,
              whiteSpace: 'nowrap'
            }}
          >
            {participant.name ?? ''}
          </span>
        </div>
        <div
          style={{
            height: `${Math.max(1.5, preset.barWidth * s)}px`,
            width: '100%',
            margin: `${9 * s}px 0 ${8 * s}px 0`,
            background: preset.barBg(accent),
            borderRadius: '99px',
            transformOrigin: 'left',
            boxShadow: `0 ${2 * s}px ${10 * s}px rgba(0,0,0,0.5)`,
            animation: resolveAnim('ltGrowBarHorizontal')
          }}
        />
        {participant.centroOrPosition && (
          <div
            style={{
              fontSize: `${centroSize * s}px`,
              ...(centroFont ? { fontFamily: centroFont } : {}),
              fontWeight: 600,
              color: centroColor,
              letterSpacing: '0.04em',
              textShadow: `0 ${2 * s}px ${14 * s}px rgba(0,0,0,0.8)`,
              whiteSpace: 'nowrap',
              animation: resolveAnim('ltTextStagger2')
            }}
          >
            {participant.centroOrPosition}
          </div>
        )}
      </div>
    );
  }

  if (style === 'sundayMorningWarmth') {
    const pillBg =
      accent && accent !== '#ea580c' ? accent : 'linear-gradient(135deg, #ea580c 0%, #c2410c 100%)';
    return (
      <div
        key={`${participant.name ?? ''}-${participant.title ?? ''}-${animKey}-sundayMorningWarmth`}
        style={{
          ...(fullBox
            ? { width: 'max-content', display: 'inline-flex', position: 'relative' }
            : { position: 'absolute', bottom: '8%', left: '5%', maxWidth: '88%', display: 'inline-flex' }),
          flexDirection: 'column',
          alignItems: 'flex-start',
          fontFamily: overrides?.fontFamily || "'Plus Jakarta Sans', sans-serif"
        }}
      >
        {participant.title && (
          <div
            style={{
              background: titleBgOverride ?? pillBg,
              color: titleColor,
              fontSize: `${titleSize * s}px`,
              ...(titleFont ? { fontFamily: titleFont } : {}),
              fontWeight: preset.titleWeight,
              letterSpacing: preset.titleTracking,
              textTransform: 'uppercase',
              padding: `${6 * s}px ${18 * s}px`,
              borderRadius: '999px',
              marginBottom: `${-12 * s}px`,
              marginLeft: `${24 * s}px`,
              zIndex: 2,
              boxShadow: `0 ${8 * s}px ${18 * s}px rgba(194, 65, 12, 0.35)`,
              whiteSpace: 'nowrap',
              animation: resolveAnim('ltSmwTag', 'cubic-bezier(0.34, 1.56, 0.64, 1)')
            }}
          >
            {participant.title}
          </div>
        )}
        <div
          style={{
            background: boxBgOverride ?? preset.boxBg,
            border: borderColOverride ? `1px solid ${borderColOverride}` : preset.boxBorder,
            borderRadius: preset.boxRadius(s),
            padding: preset.boxPadding(s),
            boxShadow: preset.boxShadow(s),
            animation: resolveAnim('ltSmwCard')
          }}
        >
          <div
            style={{
              fontSize: `${nameSize * s}px`,
              ...(nameFont ? { fontFamily: nameFont } : {}),
              fontWeight: preset.nameWeight,
              color: nameColor,
              lineHeight: 1.2,
              whiteSpace: 'nowrap'
            }}
          >
            {participant.name ?? ''}
          </div>
          {participant.centroOrPosition && (
            <div
              style={{
                fontSize: `${centroSize * s}px`,
              ...(centroFont ? { fontFamily: centroFont } : {}),
                fontWeight: 600,
                color: centroColor,
                marginTop: `${4 * s}px`,
                whiteSpace: 'nowrap'
              }}
            >
              {participant.centroOrPosition}
            </div>
          )}
        </div>
      </div>
    );
  }

  if (style === 'sermonSeriesBroadcast') {
    const amberAccent = accent || preset.accentColor;
    return (
      <div
        key={`${participant.name ?? ''}-${participant.title ?? ''}-${animKey}-sermonSeriesBroadcast`}
        style={{
          ...(fullBox
            ? { width: 'max-content', display: 'inline-flex' }
            : { position: 'absolute', bottom: '8%', left: '5%', maxWidth: '88%', display: 'inline-flex' }),
          flexDirection: 'column',
          alignItems: 'flex-start',
          fontFamily: overrides?.fontFamily || "'Montserrat', sans-serif",
          filter: preset.boxShadow(s)
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'stretch',
            overflow: 'hidden',
            borderRadius: `${8 * s}px ${8 * s}px ${8 * s}px 0`,
            animation: resolveAnim('ltSsbTop', 'cubic-bezier(0.19, 1, 0.22, 1)')
          }}
        >
          {participant.title && (
            <div
              style={{
                background: titleBgOverride ?? '#b91c1c',
                color: titleColor,
                fontSize: `${titleSize * s}px`,
              ...(titleFont ? { fontFamily: titleFont } : {}),
                fontWeight: preset.titleWeight,
                letterSpacing: preset.titleTracking,
                textTransform: 'uppercase',
                padding: `0 ${22 * s}px`,
                display: 'flex',
                alignItems: 'center',
                borderRight: `${Math.max(2, 4 * s)}px solid ${amberAccent}`,
                whiteSpace: 'nowrap'
              }}
            >
              {participant.title}
            </div>
          )}
          <div
            style={{
              background: boxBgOverride ?? preset.boxBg,
              color: nameColor,
              fontSize: `${nameSize * s}px`,
              ...(nameFont ? { fontFamily: nameFont } : {}),
              fontWeight: preset.nameWeight,
              letterSpacing: '0.02em',
              textTransform: 'uppercase',
              padding: preset.boxPadding(s),
              whiteSpace: 'nowrap'
            }}
          >
            {participant.name ?? ''}
          </div>
        </div>
        {participant.centroOrPosition && (
          <div
            style={{
              background: centroBgOverride ?? 'linear-gradient(90deg, #f8fafc 0%, #e2e8f0 100%)',
              color: centroColor,
              fontSize: `${centroSize * s}px`,
              ...(centroFont ? { fontFamily: centroFont } : {}),
              fontWeight: 700,
              letterSpacing: '0.08em',
              textTransform: 'uppercase',
              padding: `${9 * s}px ${26 * s}px`,
              borderRadius: `0 0 ${8 * s}px ${8 * s}px`,
              borderLeft: `${Math.max(2, preset.barWidth * s)}px solid ${amberAccent}`,
              whiteSpace: 'nowrap',
              animation: resolveAnim('ltSsbSub', 'cubic-bezier(0.19, 1, 0.22, 1)')
            }}
          >
            {participant.centroOrPosition}
          </div>
        )}
      </div>
    );
  }

  if (style === 'graceLightRibbon') {
    const titleBadgeBg = accent || 'rgba(245, 158, 11, 0.94)';
    return (
      <div
        key={`${participant.name ?? ''}-${participant.title ?? ''}-${animKey}-graceLightRibbon`}
        style={{
          ...(fullBox
            ? { width: 'max-content', display: 'inline-flex', position: 'relative' }
            : { position: 'absolute', bottom: '8%', left: '5%', maxWidth: '88%', display: 'inline-flex' }),
          flexDirection: 'column',
          alignItems: 'flex-start',
          fontFamily: overrides?.fontFamily || "'Plus Jakarta Sans', sans-serif",
          padding: preset.boxPadding(s)
        }}
      >
        {participant.title && (
          <div
            style={{
              background: titleBgOverride ?? titleBadgeBg,
              color: titleColor,
              fontSize: `${titleSize * s}px`,
              ...(titleFont ? { fontFamily: titleFont } : {}),
              fontWeight: preset.titleWeight,
              letterSpacing: preset.titleTracking,
              textTransform: 'uppercase',
              padding: `${4 * s}px ${14 * s}px`,
              borderRadius: `${5 * s}px`,
              marginBottom: `${8 * s}px`,
              boxShadow: `0 ${6 * s}px ${18 * s}px rgba(0, 0, 0, 0.35)`,
              whiteSpace: 'nowrap',
              animation: resolveAnim('ltGlrFadeUp', 'ease')
            }}
          >
            {participant.title}
          </div>
        )}
        <div
          style={{
            fontSize: `${nameSize * s}px`,
              ...(nameFont ? { fontFamily: nameFont } : {}),
            fontWeight: preset.nameWeight,
            color: nameColor,
            lineHeight: 1.1,
            textShadow: `0 ${4 * s}px ${20 * s}px rgba(0, 0, 0, 0.75), 0 ${1 * s}px ${4 * s}px rgba(0, 0, 0, 0.9)`,
            whiteSpace: 'nowrap',
            animation: resolveAnim('ltGlrFadeUp', 'ease')
          }}
        >
          {participant.name ?? ''}
        </div>
        <div
          style={{
            width: '100%',
            height: `${Math.max(1.5, preset.barWidth * s)}px`,
            margin: `${10 * s}px 0 ${8 * s}px 0`,
            background: preset.barBg(accent),
            transformOrigin: 'left center',
            boxShadow: `0 ${2 * s}px ${12 * s}px rgba(0, 0, 0, 0.6)`,
            animation: resolveAnim('ltGlrRule')
          }}
        />
        {participant.centroOrPosition && (
          <div
            style={{
              fontSize: `${centroSize * s}px`,
              ...(centroFont ? { fontFamily: centroFont } : {}),
              fontWeight: 600,
              color: centroColor,
              letterSpacing: '0.06em',
              textTransform: 'uppercase',
              textShadow: `0 ${2 * s}px ${14 * s}px rgba(0, 0, 0, 0.85)`,
              whiteSpace: 'nowrap',
              animation: resolveAnim('ltGlrFadeDown', 'ease')
            }}
          >
            {participant.centroOrPosition}
          </div>
        )}
      </div>
    );
  }

  if (style === 'youthRevivalDynamic') {
    const cyanBadgeBg = accent || preset.accentColor;
    return (
      <div
        key={`${participant.name ?? ''}-${participant.title ?? ''}-${animKey}-youthRevivalDynamic`}
        style={{
          ...(fullBox
            ? { width: 'max-content', display: 'inline-flex', position: 'relative' }
            : { position: 'absolute', bottom: '8%', left: '5%', maxWidth: '88%', display: 'inline-flex' }),
          alignItems: 'center',
          fontFamily: overrides?.fontFamily || "'Montserrat', sans-serif"
        }}
      >
        <div
          style={{
            width: `${Math.max(4, preset.barWidth * s)}px`,
            height: `${104 * s}px`,
            background: preset.barBg(accent),
            transform: 'skewX(-16deg)',
            borderRadius: preset.barRadius(s),
            marginRight: `${14 * s}px`,
            boxShadow: `0 0 ${26 * s}px rgba(6, 182, 212, 0.55)`,
            flexShrink: 0,
            animation: resolveAnim('ltYrdSlash', 'cubic-bezier(0.16, 1, 0.3, 1)')
          }}
        />
        <div
          style={{
            background: boxBgOverride ?? preset.boxBg,
            borderRight: `${Math.max(2, 5 * s)}px solid #f59e0b`,
            transform: 'skewX(-16deg)',
            padding: preset.boxPadding(s),
            boxShadow: preset.boxShadow(s),
            animation: resolveAnim('ltYrdPanel', 'cubic-bezier(0.16, 1, 0.3, 1)')
          }}
        >
          <div style={{ transform: 'skewX(16deg)' }}>
            {participant.title && (
              <div
                style={{
                  display: 'inline-block',
                  background: titleBgOverride ?? cyanBadgeBg,
                  color: titleColor,
                  fontSize: `${titleSize * s}px`,
              ...(titleFont ? { fontFamily: titleFont } : {}),
                  fontWeight: preset.titleWeight,
                  letterSpacing: preset.titleTracking,
                  textTransform: 'uppercase',
                  padding: `${3 * s}px ${12 * s}px`,
                  borderRadius: `${3 * s}px`,
                  marginBottom: `${6 * s}px`,
                  whiteSpace: 'nowrap'
                }}
              >
                {participant.title}
              </div>
            )}
            <div
              style={{
                fontSize: `${nameSize * s}px`,
              ...(nameFont ? { fontFamily: nameFont } : {}),
                fontWeight: preset.nameWeight,
                color: nameColor,
                textTransform: 'uppercase',
                letterSpacing: '0.02em',
                lineHeight: 1.12,
                whiteSpace: 'nowrap'
              }}
            >
              {participant.name ?? ''}
            </div>
            {participant.centroOrPosition && (
              <div
                style={{
                  fontSize: `${centroSize * s}px`,
              ...(centroFont ? { fontFamily: centroFont } : {}),
                  fontWeight: 700,
                  color: centroColor,
                  letterSpacing: '0.08em',
                  textTransform: 'uppercase',
                  marginTop: `${4 * s}px`,
                  whiteSpace: 'nowrap'
                }}
              >
                {participant.centroOrPosition}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (style === 'acousticDevotionalSubtle') {
    return (
      <div
        key={`${participant.name ?? ''}-${participant.title ?? ''}-${animKey}-acousticDevotionalSubtle`}
        style={{
          ...(fullBox
            ? { width: 'max-content', display: 'inline-flex', position: 'relative' }
            : { position: 'absolute', bottom: '8%', left: '5%', maxWidth: '88%', display: 'inline-flex' }),
          alignItems: 'center',
          gap: `${22 * s}px`,
          background: boxBgOverride ?? preset.boxBg,
          padding: preset.boxPadding(s),
          borderRadius: preset.boxRadius(s),
          fontFamily: overrides?.fontFamily || "'Inter', sans-serif",
          animation: resolveAnim('ltAdsDrift', 'ease-in-out')
        }}
      >
        <div
          style={{
            width: `${Math.max(1.5, preset.barWidth * s)}px`,
            height: `${76 * s}px`,
            background: preset.barBg(accent),
            borderRadius: preset.barRadius(s),
            flexShrink: 0,
            animation: resolveAnim('ltAdsBreathe', 'ease-in-out')
          }}
        />
        <div>
          {participant.title && (
            <div
              style={{
                fontSize: `${titleSize * s}px`,
              ...(titleFont ? { fontFamily: titleFont } : {}),
                fontWeight: preset.titleWeight,
                letterSpacing: preset.titleTracking,
                textTransform: 'uppercase',
                color: titleColor,
                whiteSpace: 'nowrap'
              }}
            >
              {participant.title}
            </div>
          )}
          <div
            style={{
              fontSize: `${nameSize * s}px`,
              ...(nameFont ? { fontFamily: nameFont } : {}),
              fontWeight: preset.nameWeight,
              color: nameColor,
              letterSpacing: '-0.01em',
              margin: `${3 * s}px 0`,
              whiteSpace: 'nowrap'
            }}
          >
            {participant.name ?? ''}
          </div>
          {participant.centroOrPosition && (
            <div
              style={{
                fontSize: `${centroSize * s}px`,
              ...(centroFont ? { fontFamily: centroFont } : {}),
                fontWeight: 400,
                color: centroColor,
                letterSpacing: '0.02em',
                whiteSpace: 'nowrap'
              }}
            >
              {participant.centroOrPosition}
            </div>
          )}
        </div>
      </div>
    );
  }

  if (style === 'apostolicKeynote') {
    const borderCol = accent || preset.accentColor;
    const borderBottomCol = accent && accent !== '#f59e0b' ? accent : '#d97706';
    const topBottomWidth = `${Math.max(1.5, preset.barWidth * s)}px`;
    return (
      <div
        key={`${participant.name ?? ''}-${participant.title ?? ''}-${animKey}-apostolicKeynote`}
        style={{
          ...(fullBox
            ? { width: 'max-content', display: 'inline-flex', position: 'relative' }
            : { position: 'absolute', bottom: '8%', left: '5%', maxWidth: '88%', display: 'inline-flex' }),
          flexDirection: 'column',
          alignItems: 'center',
          textAlign: 'center',
          background: boxBgOverride ?? preset.boxBg,
          borderTop: `${topBottomWidth} solid ${borderCol}`,
          borderBottom: `${topBottomWidth} solid ${borderBottomCol}`,
          borderLeft: '1px solid rgba(251, 191, 36, 0.3)',
          borderRight: '1px solid rgba(251, 191, 36, 0.3)',
          borderRadius: preset.boxRadius(s),
          padding: preset.boxPadding(s),
          boxShadow: preset.boxShadow(s),
          fontFamily: overrides?.fontFamily || "'Cinzel', Georgia, serif",
          animation: resolveAnim('ltAckExpand')
        }}
      >
        {participant.title && (
          <div
            style={{
              fontFamily: titleFont || "'Montserrat', sans-serif",
              fontSize: `${titleSize * s}px`,
              fontWeight: preset.titleWeight,
              letterSpacing: preset.titleTracking,
              textTransform: 'uppercase',
              color: titleColor,
              marginBottom: `${6 * s}px`,
              whiteSpace: 'nowrap',
              animation: resolveAnim('ltAckInner', 'ease')
            }}
          >
            {participant.title}
          </div>
        )}
        <div
          style={{
            fontSize: `${nameSize * s}px`,
              ...(nameFont ? { fontFamily: nameFont } : {}),
            fontWeight: preset.nameWeight,
            color: nameColor,
            letterSpacing: '0.06em',
            lineHeight: 1.15,
            whiteSpace: 'nowrap',
            animation: resolveAnim('ltAckInner', 'ease')
          }}
        >
          {participant.name ?? ''}
        </div>
        {participant.centroOrPosition && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: `${16 * s}px`,
              marginTop: `${8 * s}px`,
              animation: resolveAnim('ltAckInner', 'ease')
            }}
          >
            <span
              style={{
                height: `${Math.max(1, 1.5 * s)}px`,
                width: `${48 * s}px`,
                background: `linear-gradient(90deg, transparent, ${borderCol}, transparent)`
              }}
            />
            <span
              style={{
                fontFamily: centroFont || "'Inter', sans-serif",
                fontSize: `${centroSize * s}px`,
                fontWeight: 600,
                letterSpacing: '0.14em',
                textTransform: 'uppercase',
                color: centroColor,
                whiteSpace: 'nowrap'
              }}
            >
              {participant.centroOrPosition}
            </span>
            <span
              style={{
                height: `${Math.max(1, 1.5 * s)}px`,
                width: `${48 * s}px`,
                background: `linear-gradient(90deg, transparent, ${borderCol}, transparent)`
              }}
            />
          </div>
        )}
      </div>
    );
  }

  if (style === 'kineticTypographyCurtain') {
    return (
      <div
        key={`${participant.name ?? ''}-${participant.title ?? ''}-${animKey}-kineticTypographyCurtain`}
        style={{
          ...(fullBox
            ? { width: 'max-content', display: 'inline-flex', position: 'relative' }
            : { position: 'absolute', bottom: '8%', left: '5%', maxWidth: '88%', display: 'inline-flex' }),
          fontFamily: overrides?.fontFamily || "'Inter', sans-serif",
          alignItems: 'center',
          background: boxBgOverride ?? preset.boxBg,
          backdropFilter: preset.backdropBlur,
          WebkitBackdropFilter: preset.backdropBlur,
          padding: preset.boxPadding(s),
          borderRadius: preset.boxRadius(s),
          border: borderColOverride ? `1px solid ${borderColOverride}` : preset.boxBorder,
          boxShadow: preset.boxShadow(s),
          animation: resolveAnim('lt9WrapFade', 'ease')
        }}
      >
        {participant.title && (
          <>
            <div style={{ overflow: 'hidden', paddingRight: `${16 * s}px` }}>
              <span
                style={{
                  display: 'inline-block',
                  fontSize: `${titleSize * s}px`,
              ...(titleFont ? { fontFamily: titleFont } : {}),
                  fontWeight: preset.titleWeight,
                  letterSpacing: preset.titleTracking,
                  textTransform: 'uppercase',
                  color: titleColor,
                  whiteSpace: 'nowrap',
                  animation: resolveAnim('lt9SlideFromRight')
                }}
              >
                {participant.title}
              </span>
            </div>
            <div
              style={{
                width: `${Math.max(1.5, preset.barWidth * s)}px`,
                height: `${42 * s}px`,
                background: preset.barBg(accent),
                borderRadius: '99px',
                flexShrink: 0,
                animation: resolveAnim('lt9SpineGrow')
              }}
            />
          </>
        )}
        <div
          style={{
            overflow: 'hidden',
            paddingLeft: participant.title ? `${16 * s}px` : 0
          }}
        >
          <div
            style={{
              fontSize: `${nameSize * s}px`,
              ...(nameFont ? { fontFamily: nameFont } : {}),
              fontWeight: preset.nameWeight,
              color: nameColor,
              letterSpacing: '-0.02em',
              lineHeight: 1.15,
              whiteSpace: 'nowrap',
              animation: resolveAnim('lt9SlideFromLeft')
            }}
          >
            {participant.name ?? ''}
          </div>
          {participant.centroOrPosition && (
            <div
              style={{
                fontSize: `${centroSize * s}px`,
              ...(centroFont ? { fontFamily: centroFont } : {}),
                fontWeight: 500,
                color: centroColor,
                marginTop: `${2 * s}px`,
                whiteSpace: 'nowrap',
                animation: resolveAnim('lt9SlideFromLeft')
              }}
            >
              {participant.centroOrPosition}
            </div>
          )}
        </div>
      </div>
    );
  }

  if (style === 'classicCathedralSerif') {
    const goldAccent = accent || preset.accentColor;
    return (
      <div
        key={`${participant.name ?? ''}-${participant.title ?? ''}-${animKey}-classicCathedralSerif`}
        style={{
          ...(fullBox
            ? { width: 'max-content', display: 'inline-flex', position: 'relative' }
            : { position: 'absolute', bottom: '8%', left: '5%', maxWidth: '88%', display: 'inline-flex' }),
          flexDirection: 'column',
          background: boxBgOverride ?? preset.boxBg,
          borderLeft: `${Math.max(2, preset.barWidth * s)}px solid ${goldAccent}`,
          borderTop: '1px solid rgba(212, 175, 55, 0.35)',
          borderRight: '1px solid rgba(212, 175, 55, 0.2)',
          borderBottom: '1px solid rgba(212, 175, 55, 0.35)',
          padding: preset.boxPadding(s),
          boxShadow: preset.boxShadow(s),
          animation: resolveAnim('ltCcsBoxReveal', 'cubic-bezier(0.19, 1, 0.22, 1)')
        }}
      >
        {participant.title && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: `${10 * s}px`,
              marginBottom: `${3 * s}px`
            }}
          >
            <span
              style={{
                fontFamily: titleFont || "'Inter', sans-serif",
                fontSize: `${titleSize * s}px`,
                fontWeight: preset.titleWeight,
                letterSpacing: preset.titleTracking,
                textTransform: 'uppercase',
                color: titleColor,
                whiteSpace: 'nowrap'
              }}
            >
              {participant.title}
            </span>
            <span
              style={{
                height: `${Math.max(1, 1 * s)}px`,
                width: `${42 * s}px`,
                background: accent ? accent : 'rgba(212, 175, 55, 0.55)'
              }}
            />
          </div>
        )}
        <div
          style={{
            fontFamily: nameFont || "'Playfair Display', Georgia, serif",
            fontSize: `${nameSize * s}px`,
            fontWeight: preset.nameWeight,
            color: nameColor,
            letterSpacing: '0.01em',
            lineHeight: 1.12,
            whiteSpace: 'nowrap',
            animation: resolveAnim('ltCcsNameSlide', 'cubic-bezier(0.19, 1, 0.22, 1)')
          }}
        >
          {participant.name ?? ''}
        </div>
        {participant.centroOrPosition && (
          <div
            style={{
              marginTop: `${6 * s}px`,
              paddingTop: `${5 * s}px`,
              borderTop: '1px solid rgba(255, 255, 255, 0.12)'
            }}
          >
            <span
              style={{
                fontFamily: centroFont || "'Inter', sans-serif",
                fontSize: `${centroSize * s}px`,
                fontWeight: 500,
                letterSpacing: '0.06em',
                color: centroColor,
                textTransform: 'uppercase',
                whiteSpace: 'nowrap'
              }}
            >
              {participant.centroOrPosition}
            </span>
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      key={`${participant.name ?? ''}-${participant.title ?? ''}-${animKey}-${style}`}
      style={{
        ...(fullBox
          ? { width: 'max-content', display: 'inline-flex' }
          : { position: 'absolute', bottom: '8%', left: '5%', maxWidth: '88%', display: 'inline-flex' }),
        alignItems: 'stretch',
        fontFamily,
        animation: preset.animation ? resolveAnim('lt1Cycle') : undefined
      }}
    >
      <div
        style={{
          width: `${Math.max(2, preset.barWidth * s)}px`,
          background: preset.barBg(accent),
          borderRadius: preset.barRadius(s),
          boxShadow: preset.barGlow?.(s, accent),
          flexShrink: 0
        }}
      />
      <div
        style={{
          flex: fullBox ? 1 : undefined,
          minWidth: 0,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          background: boxBgOverride ?? preset.boxBg,
          backdropFilter: preset.backdropBlur,
          WebkitBackdropFilter: preset.backdropBlur,
          border: borderColOverride ? `1px solid ${borderColOverride}` : preset.boxBorder,
          borderLeft: 'none',
          padding: preset.boxPadding(s),
          borderRadius: preset.boxRadius(s),
          boxShadow: preset.boxShadow(s)
        }}
      >
        {participant.title && (
          <div
            style={{
              fontSize: `${titleSize * s}px`,
              ...(titleFont ? { fontFamily: titleFont } : {}),
              fontWeight: preset.titleWeight,
              textTransform: preset.titleUppercase ? 'uppercase' : undefined,
              letterSpacing: preset.titleTracking,
              color: titleColor,
              lineHeight: 1.15,
              marginBottom: `${2 * s}px`,
              whiteSpace: 'nowrap'
            }}
          >
            {participant.title}
          </div>
        )}
        <div
          style={{
            fontSize: `${nameSize * s}px`,
              ...(nameFont ? { fontFamily: nameFont } : {}),
            fontWeight: preset.nameWeight,
            color: nameColor,
            lineHeight: 1.15,
            whiteSpace: 'nowrap'
          }}
        >
          {participant.name ?? ''}
        </div>
        {participant.centroOrPosition && (
          <div
            style={{
              fontSize: `${centroSize * s}px`,
              ...(centroFont ? { fontFamily: centroFont } : {}),
              color: centroColor,
              lineHeight: 1.2,
              marginTop: `${3 * s}px`,
              whiteSpace: 'nowrap'
            }}
          >
            {participant.centroOrPosition}
          </div>
        )}
      </div>
    </div>
  );
  })();

  return (
    <div
      style={{ display: 'contents' }}
      className={animPhase === 'paused' ? 'lt-anim-paused' : undefined}
    >
      {content}
    </div>
  );
};
