import type { LiveState, RemoteParticipant } from '../../shared/types';

export const MAIN_ROOM_CAMERA_ID = 'mainRoomCamera';

function withOverflowFontSizes(base: LiveState, overflow?: LiveState['overflow']): LiveState {
  const verseMax = overflow?.verseMaxFontSize;
  const songMax = overflow?.songMaxFontSize;
  if (verseMax === undefined && songMax === undefined) return base;
  return {
    ...base,
    ...(verseMax !== undefined ? { verseMaxFontSize: verseMax } : {}),
    ...(songMax !== undefined ? { songMaxFontSize: songMax } : {})
  };
}

function applyOverflowStageLayout(
  baseParticipants: LiveState['participants'],
  overflow: LiveState['overflow']
): LiveState['participants'] {
  if (!overflow) return baseParticipants;
  return {
    ...(baseParticipants ?? {}),
    layout: overflow.layout ?? baseParticipants?.layout ?? 'full',
    liveParticipantIds: baseParticipants?.liveParticipantIds ?? [],
    fullCropSides: overflow.fullCropSides ?? baseParticipants?.fullCropSides,
    studioBackground: overflow.studioBackground ?? baseParticipants?.studioBackground,
    studioPresentationBox:
      overflow.studioPresentationBox ?? baseParticipants?.studioPresentationBox,
    studioParticipantBox:
      overflow.studioParticipantBox ?? baseParticipants?.studioParticipantBox,
    studioElements: overflow.studioElements ?? baseParticipants?.studioElements
  };
}

/**
 * Builds the effective LiveState for the Overflow Room screen:
 * - `feedSource === 'remote'`: Shows live remote participant (or slides only if none is live).
 * - `feedSource === 'camera'`: Shows Main Room Camera (if enabled), or slides only (hiding remote guests).
 * - `feedSource === 'auto'` (default): Shows live remote participant if any, else Main Room Camera if enabled.
 */
export function buildOverflowLiveState(liveState: LiveState | null): LiveState | null {
  if (!liveState) return null;

  const source = liveState.overflow?.feedSource ?? 'auto';
  const baseParticipants = liveState.participants;
  const hasLiveRemoteParticipant = (baseParticipants?.liveParticipantIds?.length ?? 0) > 0;

  if (source === 'remote' || (source === 'auto' && hasLiveRemoteParticipant)) {
    const participants = applyOverflowStageLayout(baseParticipants, liveState.overflow);
    return withOverflowFontSizes(
      participants === baseParticipants ? liveState : { ...liveState, participants },
      liveState.overflow
    );
  }

  if (!liveState.overflow?.enabled) {
    const participants = applyOverflowStageLayout(baseParticipants, liveState.overflow);
    if (source === 'camera' && hasLiveRemoteParticipant && participants) {
      return withOverflowFontSizes(
        {
          ...liveState,
          participants: {
            ...participants,
            liveParticipantIds: []
          }
        },
        liveState.overflow
      );
    }
    return withOverflowFontSizes(
      participants === baseParticipants ? liveState : { ...liveState, participants },
      liveState.overflow
    );
  }

  const syntheticCam: RemoteParticipant = {
    id: MAIN_ROOM_CAMERA_ID,
    name: 'Main Room',
    joinedAt: 0,
    status: 'live',
    audioEnabled: false,
    videoEnabled: true,
    mutedByOperator: true,
    videoHiddenByOperator: false,
    source: 'lan'
  };

  return withOverflowFontSizes(
    {
      ...liveState,
      participantList: [...(liveState.participantList ?? []), syntheticCam],
      participants: {
        ...applyOverflowStageLayout(baseParticipants, liveState.overflow),
        layout: liveState.overflow.layout ?? baseParticipants?.layout ?? 'full',
        liveParticipantIds: [MAIN_ROOM_CAMERA_ID],
        showNameplate: false
      }
    },
    liveState.overflow
  );
}
