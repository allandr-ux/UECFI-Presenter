/// <reference types="vite/client" />
import type {
  DisplayInfo,
  LiveState,
  OperatorChatMessage,
  ParticipantSignalMessage,
  ProgramItem,
  RemoteCommandMessage,
  RemoteConnectionInfo,
  ScrcpyDeviceWithCameras,
  ScrcpyQrPairSession,
  ScrcpyQrPairStatus,
  ScrcpyStartCameraOptions,
  ScrcpyStartCameraResult,
  ScrcpyStatus,
  ScrcpyWirelessResult,
  UpdateStatus,
  WhitelistedDevice
} from '../shared/types';

export interface PresenterAPI {
  isElectron: boolean;
  getDisplays: () => Promise<DisplayInfo[]>;
  openMainScreen: (displayId?: number) => Promise<boolean>;
  closeMainScreen: () => Promise<boolean>;
  isMainScreenOpen: () => Promise<boolean>;
  openOverflowScreen: (displayId?: number) => Promise<boolean>;
  closeOverflowScreen: () => Promise<boolean>;
  isOverflowScreenOpen: () => Promise<boolean>;
  updateLiveState: (state: LiveState) => void;
  updateProgramSyncBundle: (bundle: {
    programId: string;
    programName: string;
    items: ProgramItem[];
    logoSlide: ProgramItem | null;
  }) => void;
  updateBibleSyncBundle: (bundle: {
    primaryBible: import('../shared/types').BibleVersion | null;
    secondaryBible: import('../shared/types').BibleVersion | null;
    verseStyle?: Partial<ProgramItem>;
  }) => void;
  updateAudioTime: (payload: { timeSec?: number; activeBlockIndex: number }) => void;
  getInitialLiveState: () => Promise<LiveState | null>;
  onLiveStateUpdate: (callback: (state: LiveState) => void) => () => void;
  onAudioTimeUpdate: (
    callback: (payload: { timeSec?: number; activeBlockIndex: number }) => void
  ) => () => void;
  getRemoteInfo: () => Promise<RemoteConnectionInfo>;
  regenerateRemotePin: () => Promise<RemoteConnectionInfo>;
  getWhitelistedDevices: () => Promise<WhitelistedDevice[]>;
  revokeWhitelistedDevice: (deviceId: string) => Promise<WhitelistedDevice[]>;
  onWhitelistChange: (callback: (devices: WhitelistedDevice[]) => void) => () => void;
  saveMediaFile: (name: string, data: Uint8Array) => Promise<{ fileName: string; url: string }>;
  listMediaImages: () => Promise<Array<{ fileName: string; url: string; mtimeMs: number }>>;
  listMediaVideos?: () => Promise<Array<{ fileName: string; url: string; mtimeMs: number; size: number }>>;
  deleteMediaFile: (fileName: string) => Promise<boolean>;
  getSecret: (key: string) => Promise<string | null>;
  setSecret: (key: string, value: string | null) => Promise<boolean>;
  captureStageThumbnail: (rect: {
    x: number;
    y: number;
    width: number;
    height: number;
  }) => Promise<string | null>;
  copyText?: (text: string) => Promise<boolean>;
  setSignalingRelayUrl?: (url: string) => void;
  fetchCloudUrl?: (payload: {
    url: string;
    method?: string;
    headers?: Record<string, string>;
    body?: Uint8Array | string;
    timeoutMs?: number;
  }) => Promise<{ ok: boolean; status: number; statusText: string; data: Uint8Array }>;
  onRemoteClientCount: (callback: (count: number) => void) => () => void;
  onRemoteCommand: (callback: (cmd: RemoteCommandMessage) => void) => () => void;
  sendParticipantSignal: (msg: ParticipantSignalMessage) => void;
  onParticipantSignal: (callback: (msg: ParticipantSignalMessage) => void) => () => void;
  getChatHistory: () => Promise<OperatorChatMessage[]>;
  sendChatMessage: (text: string) => void;
  onChatMessage: (callback: (msg: OperatorChatMessage) => void) => () => void;
  scrcpyGetStatus: () => Promise<ScrcpyStatus>;
  scrcpyListDevicesWithCameras: () => Promise<ScrcpyDeviceWithCameras[]>;
  scrcpyStartCamera: (options: ScrcpyStartCameraOptions) => Promise<ScrcpyStartCameraResult>;
  scrcpyStopCamera: (streamId: string) => Promise<void>;
  scrcpyPairWireless: (address: string, pairingCode: string) => Promise<ScrcpyWirelessResult>;
  scrcpyConnectWireless: (address: string) => Promise<ScrcpyWirelessResult>;
  scrcpyStartQrPairing: () => Promise<ScrcpyQrPairSession>;
  scrcpyGetQrPairingStatus: (sessionId: string) => Promise<ScrcpyQrPairStatus>;
  scrcpyCancelQrPairing: (sessionId: string) => Promise<void>;
  getUpdateStatus?: () => Promise<UpdateStatus>;
  checkForUpdates?: () => Promise<UpdateStatus>;
  downloadUpdate?: () => Promise<UpdateStatus>;
  installUpdate?: () => Promise<void>;
  onUpdateStatus?: (callback: (status: UpdateStatus) => void) => () => void;
  setThemeSource?: (mode: 'system' | 'light' | 'dark') => void;
}

declare global {
  interface Window {
    presenterAPI?: PresenterAPI;
  }
}
