import { contextBridge, ipcRenderer } from 'electron';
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

contextBridge.exposeInMainWorld('presenterAPI', {
  isElectron: true,
  getDisplays: (): Promise<DisplayInfo[]> => ipcRenderer.invoke('displays:list'),
  openMainScreen: (displayId?: number): Promise<boolean> =>
    ipcRenderer.invoke('mainScreen:open', displayId),
  closeMainScreen: (): Promise<boolean> => ipcRenderer.invoke('mainScreen:close'),
  isMainScreenOpen: (): Promise<boolean> => ipcRenderer.invoke('mainScreen:isOpen'),
  openOverflowScreen: (displayId?: number): Promise<boolean> =>
    ipcRenderer.invoke('overflowScreen:open', displayId),
  closeOverflowScreen: (): Promise<boolean> => ipcRenderer.invoke('overflowScreen:close'),
  isOverflowScreenOpen: (): Promise<boolean> => ipcRenderer.invoke('overflowScreen:isOpen'),
  updateLiveState: (state: LiveState): void => {
    ipcRenderer.send('liveState:update', state);
  },
  updateProgramSyncBundle: (bundle: {
    programId: string;
    programName: string;
    items: ProgramItem[];
    logoSlide: ProgramItem | null;
  }): void => {
    ipcRenderer.send('programSync:update', bundle);
  },
  updateBibleSyncBundle: (bundle: {
    primaryBible: import('../shared/types').BibleVersion | null;
    secondaryBible: import('../shared/types').BibleVersion | null;
    verseStyle?: Partial<ProgramItem>;
  }): void => {
    ipcRenderer.send('bibleSync:update', bundle);
  },
  updateAudioTime: (payload: { timeSec?: number; activeBlockIndex: number }): void => {
    ipcRenderer.send('liveState:audioTime', payload);
  },
  getInitialLiveState: (): Promise<LiveState | null> =>
    ipcRenderer.invoke('liveState:get'),
  onLiveStateUpdate: (callback: (state: LiveState) => void): (() => void) => {
    const handler = (_event: Electron.IpcRendererEvent, state: LiveState) => callback(state);
    ipcRenderer.on('liveState:sync', handler);
    return () => ipcRenderer.removeListener('liveState:sync', handler);
  },
  onAudioTimeUpdate: (
    callback: (payload: { timeSec?: number; activeBlockIndex: number }) => void
  ): (() => void) => {
    const handler = (
      _event: Electron.IpcRendererEvent,
      payload: { timeSec?: number; activeBlockIndex: number }
    ) => callback(payload);
    ipcRenderer.on('liveState:audioTimeSync', handler);
    return () => ipcRenderer.removeListener('liveState:audioTimeSync', handler);
  },
  getRemoteInfo: (): Promise<RemoteConnectionInfo> =>
    ipcRenderer.invoke('remote:info'),
  regenerateRemotePin: (): Promise<RemoteConnectionInfo> =>
    ipcRenderer.invoke('remote:regeneratePin'),
  getWhitelistedDevices: (): Promise<WhitelistedDevice[]> =>
    ipcRenderer.invoke('remote:whitelist'),
  revokeWhitelistedDevice: (deviceId: string): Promise<WhitelistedDevice[]> =>
    ipcRenderer.invoke('remote:revokeDevice', deviceId),
  onWhitelistChange: (callback: (devices: WhitelistedDevice[]) => void): (() => void) => {
    const handler = (_event: Electron.IpcRendererEvent, devices: WhitelistedDevice[]) =>
      callback(devices);
    ipcRenderer.on('remote:whitelistChanged', handler);
    return () => ipcRenderer.removeListener('remote:whitelistChanged', handler);
  },
  saveMediaFile: (name: string, data: Uint8Array): Promise<{ fileName: string; url: string }> =>
    ipcRenderer.invoke('media:save', { name, data }),
  listMediaImages: (): Promise<Array<{ fileName: string; url: string; mtimeMs: number }>> =>
    ipcRenderer.invoke('media:listImages'),
  listMediaVideos: (): Promise<Array<{ fileName: string; url: string; mtimeMs: number; size: number }>> =>
    ipcRenderer.invoke('media:listVideos'),
  deleteMediaFile: (fileName: string): Promise<boolean> =>
    ipcRenderer.invoke('media:delete', fileName),
  getSecret: (key: string): Promise<string | null> =>
    ipcRenderer.invoke('secrets:get', key),
  setSecret: (key: string, value: string | null): Promise<boolean> =>
    ipcRenderer.invoke('secrets:set', { key, value }),
  captureStageThumbnail: (rect: {
    x: number;
    y: number;
    width: number;
    height: number;
  }): Promise<string | null> => ipcRenderer.invoke('stage:captureThumbnail', rect),
  copyText: (text: string): Promise<boolean> =>
    ipcRenderer.invoke('clipboard:writeText', text),
  setSignalingRelayUrl: (url: string): void => {
    ipcRenderer.send('signaling:setRelayUrl', url);
  },
  fetchCloudUrl: (payload: {
    url: string;
    method?: string;
    headers?: Record<string, string>;
    body?: Uint8Array | string;
    timeoutMs?: number;
  }): Promise<{ ok: boolean; status: number; statusText: string; data: Uint8Array }> =>
    ipcRenderer.invoke('cloud:fetch', payload),
  onRemoteClientCount: (callback: (count: number) => void): (() => void) => {
    const handler = (_event: Electron.IpcRendererEvent, count: number) => callback(count);
    ipcRenderer.on('remote:clientCount', handler);
    return () => ipcRenderer.removeListener('remote:clientCount', handler);
  },
  onRemoteCommand: (callback: (cmd: RemoteCommandMessage) => void): (() => void) => {
    const handler = (_event: Electron.IpcRendererEvent, cmd: RemoteCommandMessage) =>
      callback(cmd);
    ipcRenderer.on('remote:command', handler);
    return () => ipcRenderer.removeListener('remote:command', handler);
  },
  sendParticipantSignal: (msg: ParticipantSignalMessage): void => {
    ipcRenderer.send('participants:signal', msg);
  },
  onParticipantSignal: (callback: (msg: ParticipantSignalMessage) => void): (() => void) => {
    const handler = (_event: Electron.IpcRendererEvent, msg: ParticipantSignalMessage) =>
      callback(msg);
    ipcRenderer.on('participants:signal', handler);
    return () => ipcRenderer.removeListener('participants:signal', handler);
  },
  getChatHistory: (): Promise<OperatorChatMessage[]> =>
    ipcRenderer.invoke('chat:getHistory'),
  sendChatMessage: (text: string): void => {
    ipcRenderer.send('chat:send', text);
  },
  onChatMessage: (callback: (msg: OperatorChatMessage) => void): (() => void) => {
    const handler = (_event: Electron.IpcRendererEvent, msg: OperatorChatMessage) =>
      callback(msg);
    ipcRenderer.on('remote:chatMessage', handler);
    return () => ipcRenderer.removeListener('remote:chatMessage', handler);
  },
  scrcpyGetStatus: (): Promise<ScrcpyStatus> => ipcRenderer.invoke('scrcpy:status'),
  scrcpyListDevicesWithCameras: (): Promise<ScrcpyDeviceWithCameras[]> =>
    ipcRenderer.invoke('scrcpy:listDevicesWithCameras'),
  scrcpyStartCamera: (options: ScrcpyStartCameraOptions): Promise<ScrcpyStartCameraResult> =>
    ipcRenderer.invoke('scrcpy:startCamera', options),
  scrcpyStopCamera: (streamId: string): Promise<void> =>
    ipcRenderer.invoke('scrcpy:stopCamera', streamId),
  scrcpyPairWireless: (address: string, pairingCode: string): Promise<ScrcpyWirelessResult> =>
    ipcRenderer.invoke('scrcpy:pairWireless', { address, pairingCode }),
  scrcpyConnectWireless: (address: string): Promise<ScrcpyWirelessResult> =>
    ipcRenderer.invoke('scrcpy:connectWireless', address),
  scrcpyStartQrPairing: (): Promise<ScrcpyQrPairSession> =>
    ipcRenderer.invoke('scrcpy:startQrPairing'),
  scrcpyGetQrPairingStatus: (sessionId: string): Promise<ScrcpyQrPairStatus> =>
    ipcRenderer.invoke('scrcpy:getQrPairingStatus', sessionId),
  scrcpyCancelQrPairing: (sessionId: string): Promise<void> =>
    ipcRenderer.invoke('scrcpy:cancelQrPairing', sessionId),
  getUpdateStatus: (): Promise<UpdateStatus> => ipcRenderer.invoke('updater:status'),
  checkForUpdates: (): Promise<UpdateStatus> => ipcRenderer.invoke('updater:check'),
  downloadUpdate: (): Promise<UpdateStatus> => ipcRenderer.invoke('updater:download'),
  installUpdate: (): Promise<void> => ipcRenderer.invoke('updater:install'),
  onUpdateStatus: (callback: (status: UpdateStatus) => void): (() => void) => {
    const handler = (_event: Electron.IpcRendererEvent, status: UpdateStatus) => callback(status);
    ipcRenderer.on('updater:statusChanged', handler);
    return () => ipcRenderer.removeListener('updater:statusChanged', handler);
  },
  setThemeSource: (mode: 'system' | 'light' | 'dark'): void => {
    ipcRenderer.send('theme:set', mode);
  }
});
