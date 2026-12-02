import { app } from 'electron';
import { execFile, spawn, type ChildProcess } from 'child_process';
import crypto from 'crypto';
import fs from 'fs';
import net from 'net';
import os from 'os';
import path from 'path';
import type { WebSocket } from 'ws';
import type {
  ScrcpyCameraInfo,
  ScrcpyDeviceInfo,
  ScrcpyDeviceWithCameras,
  ScrcpyQrPairSession,
  ScrcpyQrPairStatus,
  ScrcpyStartCameraOptions,
  ScrcpyStartCameraResult,
  ScrcpyStatus,
  ScrcpyWirelessResult
} from '../shared/types';

// Version of the bundled Genymobile/scrcpy server JAR. Must match the protocol
// arguments passed to `com.genymobile.scrcpy.Server`.
const SCRCPY_SERVER_VERSION = '5.0.1';
const DEVICE_SERVER_PATH = '/data/local/tmp/scrcpy-server.jar';

interface ActiveScrcpyStream {
  streamId: string;
  serial: string;
  cameraId: string;
  scid: string;
  width: number;
  height: number;
  codec: string;
  tcpServer: net.Server;
  socket: net.Socket | null;
  process: ChildProcess;
  clients: Set<WebSocket>;
  // Cached H.264 SPS/PPS config packet so late-joining WebSocket clients can
  // initialize their WebCodecs VideoDecoder immediately.
  lastConfigFrame: Buffer | null;
  lastKeyFrame: Buffer | null;
  stopped: boolean;
}

/**
 * Manages ADB device discovery and scrcpy-server camera streams so Android
 * phones connected over USB can act as low-latency Centro Cam inputs.
 */
export class ScrcpyManager {
  private adbPath: string | null = null;
  private serverPath: string | null = null;
  private pushPromises = new Map<string, Promise<void>>();
  private listDevicesInFlight: Promise<ScrcpyDeviceWithCameras[]> | null = null;
  private activeStreams = new Map<string, ActiveScrcpyStream>();
  private qrSessions = new Map<
    string,
    {
      status: ScrcpyQrPairStatus;
      timer: NodeJS.Timeout | null;
      cancelled: boolean;
    }
  >();

  constructor() {
    this.adbPath = this.resolveAdbPath();
    this.serverPath = this.resolveServerPath();
  }

  /**
   * Locate the `adb` binary across packaged resources, common macOS/Windows
   * Android SDK paths, and system PATH.
   */
  private resolveAdbPath(): string | null {
    const isWin = process.platform === 'win32';
    const exe = isWin ? 'adb.exe' : 'adb';
    const home = os.homedir();

    const candidates: string[] = [];
    if (process.env.ADB_PATH) {
      candidates.push(process.env.ADB_PATH);
    }
    if (app.isPackaged) {
      candidates.push(path.join(process.resourcesPath, 'scrcpy', exe));
    }
    candidates.push(
      path.resolve(__dirname, '..', '..', 'resources', 'scrcpy', exe),
      path.resolve(app.getAppPath(), 'resources', 'scrcpy', exe)
    );

    if (isWin) {
      const localAppData = process.env.LOCALAPPDATA || path.join(home, 'AppData', 'Local');
      candidates.push(
        path.join(localAppData, 'Android', 'Sdk', 'platform-tools', 'adb.exe'),
        'C:\\platform-tools\\adb.exe'
      );
    } else {
      candidates.push(
        '/opt/homebrew/bin/adb',
        '/usr/local/bin/adb',
        path.join(home, 'Library', 'Android', 'sdk', 'platform-tools', 'adb'),
        path.join(home, 'Android', 'Sdk', 'platform-tools', 'adb')
      );
    }

    for (const candidate of candidates) {
      if (candidate && fs.existsSync(candidate)) {
        return candidate;
      }
    }

    // Fall back to PATH lookup (validated asynchronously on first command)
    return exe;
  }

  /**
   * Locate the platform-independent `scrcpy-server` DEX JAR.
   */
  private resolveServerPath(): string | null {
    const candidates: string[] = [];
    if (app.isPackaged) {
      candidates.push(path.join(process.resourcesPath, 'scrcpy', 'scrcpy-server'));
    }
    candidates.push(
      path.resolve(__dirname, '..', '..', 'resources', 'scrcpy', 'scrcpy-server'),
      path.resolve(app.getAppPath(), 'resources', 'scrcpy', 'scrcpy-server'),
      '/opt/homebrew/share/scrcpy/scrcpy-server',
      '/usr/local/share/scrcpy/scrcpy-server'
    );

    for (const candidate of candidates) {
      if (candidate && fs.existsSync(candidate)) {
        return candidate;
      }
    }
    return null;
  }

  private execAdb(args: string[], timeoutMs = 8000): Promise<{ stdout: string; stderr: string }> {
    const adb = this.adbPath || (process.platform === 'win32' ? 'adb.exe' : 'adb');
    return new Promise((resolve, reject) => {
      execFile(adb, args, { timeout: timeoutMs, maxBuffer: 2 * 1024 * 1024 }, (err, stdout, stderr) => {
        if (err) {
          reject(new Error(stderr?.trim() || err.message));
          return;
        }
        resolve({ stdout: stdout ?? '', stderr: stderr ?? '' });
      });
    });
  }

  async getStatus(): Promise<ScrcpyStatus> {
    this.adbPath = this.resolveAdbPath();
    this.serverPath = this.resolveServerPath();
    let adbAvailable = false;
    let resolvedAdb: string | null = this.adbPath;
    try {
      await this.execAdb(['version'], 3000);
      adbAvailable = true;
    } catch {
      adbAvailable = false;
      resolvedAdb = null;
    }
    return {
      adbAvailable,
      adbPath: resolvedAdb,
      serverAvailable: Boolean(this.serverPath),
      serverPath: this.serverPath,
      serverVersion: SCRCPY_SERVER_VERSION
    };
  }

  /**
   * Parse `adb devices -l` output into structured device entries.
   */
  async listDevices(): Promise<ScrcpyDeviceInfo[]> {
    const { stdout } = await this.execAdb(['devices', '-l'], 5000);
    const lines = stdout.split(/\r?\n/).slice(1);
    const devices: ScrcpyDeviceInfo[] = [];

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) continue;
      const parts = line.split(/\s+/);
      const serial = parts[0];
      const state = parts[1];
      if (!serial || !state) continue;

      let model = serial;
      let product: string | undefined;
      for (const token of parts.slice(2)) {
        if (token.startsWith('model:')) {
          model = token.slice('model:'.length).replace(/_/g, ' ');
        } else if (token.startsWith('product:')) {
          product = token.slice('product:'.length);
        }
      }

      devices.push({ serial, state, model, product });
    }
    return devices;
  }

  private async ensureServerPushed(serial: string): Promise<void> {
    if (!this.serverPath) {
      throw new Error('scrcpy-server binary not found in resources/scrcpy.');
    }

    const inflight = this.pushPromises.get(serial);
    if (inflight) {
      await inflight;
      return;
    }

    const pushTask = this.execAdb(['-s', serial, 'push', this.serverPath, DEVICE_SERVER_PATH], 15000)
      .then(() => undefined)
      .finally(() => {
        this.pushPromises.delete(serial);
      });

    this.pushPromises.set(serial, pushTask);
    await pushTask;
  }

  /**
   * Query physical cameras exposed by Android's Camera2 API via scrcpy-server.
   */
  async listCameras(serial: string): Promise<ScrcpyCameraInfo[]> {
    await this.ensureServerPushed(serial);
    const { stdout, stderr } = await this.execAdb(
      [
        '-s',
        serial,
        'shell',
        `CLASSPATH=${DEVICE_SERVER_PATH}`,
        'app_process',
        '/',
        'com.genymobile.scrcpy.Server',
        SCRCPY_SERVER_VERSION,
        'list_cameras=true',
        'cleanup=false'
      ],
      10000
    );

    const combined = `${stdout}\n${stderr}`;
    const cameras: ScrcpyCameraInfo[] = [];
    // Example line from scrcpy-server:
    //     --camera-id=0    (back, 4080x3072, fps=[15, 24, 30, 60])
    const lineRegex = /--camera-id=(\S+)\s+\(([^)]+)\)/g;
    let match: RegExpExecArray | null;
    while ((match = lineRegex.exec(combined)) !== null) {
      const id = match[1];
      const details = match[2];
      const facingMatch = details.match(/\b(front|back|external)\b/i);
      const facingRaw = facingMatch ? facingMatch[1].toLowerCase() : 'unknown';
      const facing: ScrcpyCameraInfo['facing'] =
        facingRaw === 'front' || facingRaw === 'back' || facingRaw === 'external'
          ? facingRaw
          : 'unknown';
      const resMatch = details.match(/\b(\d+x\d+)\b/);
      const fpsMatch = details.match(/fps=[\[{]([^\]}]+)[\]}]/);
      const fps = fpsMatch
        ? fpsMatch[1]
            .split(',')
            .map((v) => Number(v.trim()))
            .filter((n) => Number.isFinite(n))
        : undefined;

      cameras.push({
        id,
        facing,
        resolution: resMatch?.[1],
        fps
      });
    }
    return cameras;
  }

  async listDevicesWithCameras(): Promise<ScrcpyDeviceWithCameras[]> {
    if (this.listDevicesInFlight) {
      return this.listDevicesInFlight;
    }
    this.listDevicesInFlight = this.doListDevicesWithCameras().finally(() => {
      this.listDevicesInFlight = null;
    });
    return this.listDevicesInFlight;
  }

  private async doListDevicesWithCameras(): Promise<ScrcpyDeviceWithCameras[]> {
    const status = await this.getStatus();
    if (!status.adbAvailable || !status.serverAvailable) {
      return [];
    }
    const devices = await this.listDevices();
    const results: ScrcpyDeviceWithCameras[] = [];

    for (const dev of devices) {
      if (dev.state !== 'device') {
        results.push({
          ...dev,
          cameras: [],
          error:
            dev.state === 'unauthorized'
              ? 'USB debugging not authorized — tap "Allow" on the phone.'
              : `Device state: ${dev.state}`
        });
        continue;
      }
      try {
        const cameras = await this.listCameras(dev.serial);
        results.push({ ...dev, cameras });
      } catch (err) {
        results.push({
          ...dev,
          cameras: [],
          error: err instanceof Error ? err.message : 'Failed to list cameras'
        });
      }
    }
    return results;
  }

  /**
   * Start (or reuse) an H.264 camera stream from an Android device via
   * `adb reverse` + `scrcpy-server` and broadcast packets to WebSocket clients.
   */
  async startCamera(options: ScrcpyStartCameraOptions): Promise<ScrcpyStartCameraResult> {
    const {
      serial,
      cameraId,
      width = 1280,
      height = 720,
      fps = 30,
      bitrate = 6_000_000
    } = options;

    if (!/^[a-zA-Z0-9._-]+$/.test(cameraId)) {
      throw new Error('Invalid cameraId.');
    }

    const streamId = `${serial}:${cameraId}`;
    const existing = this.activeStreams.get(streamId);
    if (existing && !existing.stopped) {
      // If resolution changed significantly (e.g. preview vs active 720p), restart
      // so the USB/encoder budget matches what OperatorConsole requested.
      if (existing.width === width && existing.height === height) {
        return {
          streamId,
          wsPath: `/ws/scrcpy?streamId=${encodeURIComponent(streamId)}`,
          width: existing.width,
          height: existing.height,
          codec: existing.codec
        };
      }
      await this.stopCamera(streamId);
    }

    await this.ensureServerPushed(serial);

    // Scrcpy expects a 31-bit positive hex scid.
    const scid = (crypto.randomBytes(4).readUInt32BE(0) & 0x7fffffff)
      .toString(16)
      .padStart(8, '0');

    const tcpServer = net.createServer();
    await new Promise<void>((resolve, reject) => {
      tcpServer.once('error', reject);
      tcpServer.listen(0, '127.0.0.1', () => {
        tcpServer.removeListener('error', reject);
        resolve();
      });
    });

    const address = tcpServer.address();
    if (!address || typeof address === 'string') {
      tcpServer.close();
      throw new Error('Failed to bind local TCP port for scrcpy stream.');
    }

    const localPort = address.port;
    const socketName = `scrcpy_${scid}`;

    try {
      await this.execAdb(['-s', serial, 'reverse', `localabstract:${socketName}`, `tcp:${localPort}`]);
    } catch (err) {
      tcpServer.close();
      throw err;
    }

    const adb = this.adbPath || (process.platform === 'win32' ? 'adb.exe' : 'adb');
    const serverArgs = [
      '-s',
      serial,
      'shell',
      `CLASSPATH=${DEVICE_SERVER_PATH}`,
      'app_process',
      '/',
      'com.genymobile.scrcpy.Server',
      SCRCPY_SERVER_VERSION,
      `scid=${scid}`,
      'log_level=info',
      'video_source=camera',
      `camera_id=${cameraId}`,
      `camera_size=${width}x${height}`,
      `camera_fps=${fps}`,
      `video_bit_rate=${bitrate}`,
      'video_codec=h264',
      'control=false',
      'audio=false',
      'send_dummy_byte=false',
      'send_device_meta=false',
      'send_codec_meta=true',
      'send_frame_meta=true',
      'tunnel_forward=false',
      'cleanup=false'
    ];

    const proc = spawn(adb, serverArgs, { stdio: ['ignore', 'pipe', 'pipe'] });

    const stream: ActiveScrcpyStream = {
      streamId,
      serial,
      cameraId,
      scid,
      width,
      height,
      codec: 'h264',
      tcpServer,
      socket: null,
      process: proc,
      clients: new Set(),
      lastConfigFrame: null,
      lastKeyFrame: null,
      stopped: false
    };
    this.activeStreams.set(streamId, stream);

    // Wait for the Android scrcpy-server to connect and send the 4-byte codec ID.
    await new Promise<void>((resolve, reject) => {
      let settled = false;
      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          reject(new Error('Timed out waiting for Android scrcpy camera stream.'));
        }
      }, 10000);

      let stderrBuf = '';
      proc.stderr?.on('data', (chunk: Buffer) => {
        stderrBuf += chunk.toString('utf8');
      });

      proc.once('exit', (code) => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          reject(new Error(stderrBuf.trim() || `scrcpy-server exited with code ${code}`));
        } else if (!stream.stopped) {
          void this.stopCamera(streamId);
        }
      });

      tcpServer.once('connection', (sock) => {
        stream.socket = sock;
        sock.setNoDelay(true);

        // Incremental binary parser for scrcpy v5.0.1 stream:
        // [4B codec_id] followed by [12B header (+ payload if media packet)]...
        let buffer: Buffer = Buffer.alloc(0);
        let codecRead = false;

        sock.on('data', (chunk: Buffer) => {
          if (buffer.length + chunk.length > 16 * 1024 * 1024) {
            void this.stopCamera(streamId);
            return;
          }
          buffer = buffer.length === 0 ? chunk : Buffer.concat([buffer, chunk]);

          if (!codecRead) {
            if (buffer.length < 4) return;
            const codecId = buffer.readUInt32BE(0);
            buffer = buffer.subarray(4);
            codecRead = true;

            if (codecId === 0 || codecId === 1) {
              if (!settled) {
                settled = true;
                clearTimeout(timer);
                reject(new Error('Android camera stream failed to initialize on device.'));
              }
              void this.stopCamera(streamId);
              return;
            }
            if (!settled) {
              settled = true;
              clearTimeout(timer);
              resolve();
            }
          }

          while (buffer.length >= 12) {
            const firstByte = buffer[0];
            const isSessionPacket = (firstByte & 0x80) !== 0;

            if (isSessionPacket) {
              stream.width = buffer.readUInt32BE(4);
              stream.height = buffer.readUInt32BE(8);
              buffer = buffer.subarray(12);
              continue;
            }

            const payloadSize = buffer.readUInt32BE(8);
            if (payloadSize > 16 * 1024 * 1024) {
              void this.stopCamera(streamId);
              return;
            }
            if (buffer.length < 12 + payloadSize) {
              break;
            }

            const isConfig = (firstByte & 0x40) !== 0;
            const isKeyFrame = (firstByte & 0x20) !== 0;
            const ptsHigh = buffer.readUInt32BE(0) & 0x1fffffff;
            const ptsLow = buffer.readUInt32BE(4);
            const ptsUs = ptsHigh * 0x100000000 + ptsLow;

            const payload = buffer.subarray(12, 12 + payloadSize);
            buffer = buffer.subarray(12 + payloadSize);

            // Build 17-byte frame header for WebSocket clients:
            // [1B flags][8B ptsUs BigUInt64BE][4B width UInt32BE][4B height UInt32BE][payload]
            const outFrame = Buffer.allocUnsafe(17 + payload.length);
            outFrame[0] = (isConfig ? 1 : 0) | (isKeyFrame ? 2 : 0);
            outFrame.writeBigUInt64BE(BigInt(Math.max(0, Math.floor(ptsUs))), 1);
            outFrame.writeUInt32BE(stream.width, 9);
            outFrame.writeUInt32BE(stream.height, 13);
            payload.copy(outFrame, 17);

            if (isConfig) {
              stream.lastConfigFrame = outFrame;
            } else if (isKeyFrame) {
              stream.lastKeyFrame = outFrame;
            }

            for (const ws of stream.clients) {
              if (ws.readyState === 1 /* WebSocket.OPEN */) {
                ws.send(outFrame);
              }
            }
          }
        });

        sock.on('close', () => {
          if (!stream.stopped) {
            void this.stopCamera(streamId);
          }
        });
      });
    }).catch(async (err) => {
      await this.stopCamera(streamId);
      throw err;
    });

    return {
      streamId,
      wsPath: `/ws/scrcpy?streamId=${encodeURIComponent(streamId)}`,
      width: stream.width,
      height: stream.height,
      codec: stream.codec
    };
  }

  /**
   * Attach a renderer WebSocket client to an active scrcpy stream, replaying
   * the latest H.264 config (SPS/PPS) and keyframe if available.
   */
  attachWebSocketClient(streamId: string, ws: WebSocket): boolean {
    const stream = this.activeStreams.get(streamId);
    if (!stream || stream.stopped) {
      return false;
    }
    stream.clients.add(ws);
    if (stream.lastConfigFrame && ws.readyState === 1) {
      ws.send(stream.lastConfigFrame);
    }
    if (stream.lastKeyFrame && ws.readyState === 1) {
      ws.send(stream.lastKeyFrame);
    }
    ws.on('close', () => {
      stream.clients.delete(ws);
    });
    return true;
  }

  async stopCamera(streamId: string): Promise<void> {
    const stream = this.activeStreams.get(streamId);
    if (!stream || stream.stopped) return;
    stream.stopped = true;
    this.activeStreams.delete(streamId);

    for (const ws of stream.clients) {
      try {
        ws.close();
      } catch {
        // Ignore close errors
      }
    }
    stream.clients.clear();

    try {
      stream.socket?.destroy();
    } catch {
      // Ignore
    }
    try {
      stream.tcpServer.close();
    } catch {
      // Ignore
    }
    try {
      stream.process.kill('SIGTERM');
    } catch {
      // Ignore
    }
    try {
      await this.execAdb(
        ['-s', stream.serial, 'reverse', '--remove', `localabstract:scrcpy_${stream.scid}`],
        3000
      );
    } catch {
      // Device may already be disconnected
    }
  }

  async stopAll(): Promise<void> {
    const ids = Array.from(this.activeStreams.keys());
    await Promise.all(ids.map((id) => this.stopCamera(id)));
  }

  /**
   * Pair a phone over Android 11+ Wireless Debugging (`adb pair <ip>:<port> <code>`).
   */
  async pairWireless(address: string, pairingCode: string): Promise<ScrcpyWirelessResult> {
    const target = address.trim();
    const code = pairingCode.trim();
    if (!target || !target.includes(':')) {
      return { ok: false, message: 'Enter IP:PairingPort (e.g. 192.168.1.45:37421).' };
    }
    if (!code) {
      return { ok: false, message: 'Enter the 6-digit pairing code shown on your phone.' };
    }
    try {
      const { stdout, stderr } = await this.execAdb(['pair', target, code], 15000);
      const output = `${stdout}\n${stderr}`.trim();
      if (/successfully paired/i.test(output)) {
        return { ok: true, message: output };
      }
      return { ok: false, message: output || 'Pairing failed.' };
    } catch (err) {
      return { ok: false, message: err instanceof Error ? err.message : 'Pairing failed.' };
    }
  }

  /**
   * Connect to a wireless ADB device (`adb connect <ip>:<port>`).
   */
  async connectWireless(address: string): Promise<ScrcpyWirelessResult> {
    const raw = address.trim();
    if (!raw) {
      return { ok: false, message: 'Enter IP:Port (e.g. 192.168.1.45:37421 or 192.168.1.45).' };
    }
    const target = raw.includes(':') ? raw : `${raw}:5555`;
    try {
      const { stdout, stderr } = await this.execAdb(['connect', target], 10000);
      const output = `${stdout}\n${stderr}`.trim();
      if (/connected to|already connected/i.test(output)) {
        return { ok: true, message: output };
      }
      return { ok: false, message: output || `Could not connect to ${target}.` };
    } catch (err) {
      return { ok: false, message: err instanceof Error ? err.message : 'Connection failed.' };
    }
  }

  /**
   * Start an Android 11+ Wireless Debugging QR code pairing session.
   * Generates `WIFI:T:ADB;S:<service>;P:<password>;;` and watches `adb mdns services`
   * for `_adb-tls-pairing._tcp` matching `<service>`, then pairs and auto-connects.
   */
  startQrPairing(): ScrcpyQrPairSession {
    const sessionId = crypto.randomUUID();
    const serviceName = `ADB_WIFI_${crypto.randomBytes(4).toString('hex')}`;
    const password = crypto.randomBytes(6).toString('base64url').slice(0, 10);
    const qrText = `WIFI:T:ADB;S:${serviceName};P:${password};;`;

    const state: {
      status: ScrcpyQrPairStatus;
      timer: NodeJS.Timeout | null;
      cancelled: boolean;
    } = {
      status: {
        status: 'waiting',
        message: 'Waiting for phone to scan QR code…'
      },
      timer: null,
      cancelled: false
    };
    this.qrSessions.set(sessionId, state);

    const startedAt = Date.now();
    let busy = false;

    const scheduleSessionEvict = () => {
      const evictTimer = setTimeout(() => {
        this.qrSessions.delete(sessionId);
      }, 60_000);
      if (evictTimer.unref) evictTimer.unref();
    };

    const poll = async () => {
      if (state.cancelled || busy) return;
      if (Date.now() - startedAt > 90_000) {
        state.status = { status: 'error', message: 'QR pairing timed out. Try again.' };
        if (state.timer) clearInterval(state.timer);
        state.timer = null;
        scheduleSessionEvict();
        return;
      }

      busy = true;
      try {
        const { stdout } = await this.execAdb(['mdns', 'services'], 4000);
        const lines = stdout.split(/\r?\n/);
        let pairingEndpoint: string | null = null;

        for (const line of lines) {
          const parts = line.trim().split(/\s+/);
          if (parts.length < 3) continue;
          const [instanceName, svcType, endpoint] = parts;
          if (
            svcType.includes('_adb-tls-pairing._tcp') &&
            (instanceName === serviceName || instanceName.includes(serviceName))
          ) {
            pairingEndpoint = endpoint;
            break;
          }
        }

        if (!pairingEndpoint) return;

        // Stop polling while pairing + connecting
        if (state.timer) {
          clearInterval(state.timer);
          state.timer = null;
        }

        const pairRes = await this.pairWireless(pairingEndpoint, password);
        if (!pairRes.ok) {
          state.status = { status: 'error', message: pairRes.message };
          return;
        }

        state.status = { status: 'paired', message: 'Paired! Connecting to phone…' };

        // After pairing, look for `_adb-tls-connect._tcp` on the same IP to auto-connect
        const pairedIp = pairingEndpoint.split(':')[0];
        let connected = false;
        for (let attempt = 0; attempt < 8 && !state.cancelled; attempt++) {
          await new Promise((r) => setTimeout(r, 750));
          try {
            const { stdout: mdnsOut } = await this.execAdb(['mdns', 'services'], 4000);
            for (const line of mdnsOut.split(/\r?\n/)) {
              const parts = line.trim().split(/\s+/);
              if (parts.length < 3) continue;
              const [, svcType, endpoint] = parts;
              if (svcType.includes('_adb-tls-connect._tcp') && endpoint.startsWith(`${pairedIp}:`)) {
                const connRes = await this.connectWireless(endpoint);
                if (connRes.ok) {
                  connected = true;
                  state.status = {
                    status: 'connected',
                    message: `Paired and connected (${endpoint})`
                  };
                  break;
                }
              }
            }
            if (connected) break;
          } catch {
            // Retry next iteration
          }
        }

        if (!connected && !state.cancelled) {
          state.status = {
            status: 'paired',
            message: 'Paired! If it does not appear automatically, enter the IP:Port shown on Wireless debugging.'
          };
        }
        scheduleSessionEvict();
      } catch {
        // Ignore transient mdns poll errors
      } finally {
        busy = false;
      }
    };

    state.timer = setInterval(() => {
      void poll();
    }, 800);

    return { sessionId, qrText, serviceName, password };
  }

  getQrPairingStatus(sessionId: string): ScrcpyQrPairStatus {
    const entry = this.qrSessions.get(sessionId);
    if (!entry) {
      return { status: 'error', message: 'Pairing session not found.' };
    }
    return entry.status;
  }

  cancelQrPairing(sessionId: string): void {
    const entry = this.qrSessions.get(sessionId);
    if (!entry) return;
    entry.cancelled = true;
    if (entry.timer) {
      clearInterval(entry.timer);
      entry.timer = null;
    }
    if (entry.status.status === 'waiting') {
      entry.status = { status: 'cancelled', message: 'QR pairing cancelled.' };
    }
    this.qrSessions.delete(sessionId);
  }
}
