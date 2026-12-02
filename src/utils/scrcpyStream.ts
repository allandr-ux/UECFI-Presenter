export const SCRCPY_DEVICE_PREFIX = 'scrcpy:';

export function isScrcpyDeviceId(deviceId: string): boolean {
  return deviceId.startsWith(SCRCPY_DEVICE_PREFIX);
}

export function makeScrcpyDeviceId(serial: string, cameraId: string): string {
  return `${SCRCPY_DEVICE_PREFIX}${encodeURIComponent(serial)}:${encodeURIComponent(cameraId)}`;
}

export function parseScrcpyDeviceId(deviceId: string): { serial: string; cameraId: string } | null {
  if (!isScrcpyDeviceId(deviceId)) return null;
  const rest = deviceId.slice(SCRCPY_DEVICE_PREFIX.length);
  const idx = rest.indexOf(':');
  if (idx <= 0) return null;
  return {
    serial: decodeURIComponent(rest.slice(0, idx)),
    cameraId: decodeURIComponent(rest.slice(idx + 1))
  };
}

/**
 * Extract the `avc1.PPCCLL` codec string from an Annex B SPS NALU so
 * WebCodecs VideoDecoder accepts Baseline, Main, or High profile streams.
 */
function extractAvcCodecFromAnnexB(data: Uint8Array): string {
  for (let i = 0; i + 4 < data.length; i++) {
    const is4Byte =
      data[i] === 0 && data[i + 1] === 0 && data[i + 2] === 0 && data[i + 3] === 1;
    const is3Byte = data[i] === 0 && data[i + 1] === 0 && data[i + 2] === 1;
    if (!is4Byte && !is3Byte) continue;

    const nalOffset = i + (is4Byte ? 4 : 3);
    if (nalOffset + 3 < data.length && (data[nalOffset] & 0x1f) === 7) {
      const profile = data[nalOffset + 1].toString(16).padStart(2, '0');
      const constraints = data[nalOffset + 2].toString(16).padStart(2, '0');
      const level = data[nalOffset + 3].toString(16).padStart(2, '0');
      return `avc1.${profile}${constraints}${level}`;
    }
  }
  return 'avc1.42E01E';
}

interface MediaStreamTrackGeneratorLike extends MediaStreamTrack {
  writable: WritableStream<VideoFrame>;
}

/**
 * Opens an Android camera via Electron's Scrcpy/ADB bridge and decodes the
 * incoming Annex B H.264 stream with WebCodecs into a standard MediaStream.
 */
export async function openScrcpyCameraStream(
  deviceId: string,
  previewOnly = false
): Promise<MediaStream | null> {
  const parsed = parseScrcpyDeviceId(deviceId);
  if (!parsed || !window.presenterAPI) return null;

  if (typeof VideoDecoder === 'undefined') {
    throw new Error('WebCodecs VideoDecoder is not supported in this environment.');
  }

  const remoteInfo = await window.presenterAPI.getRemoteInfo();
  const port = remoteInfo.port || 4850;

  const width = previewOnly ? 640 : 1920;
  const height = previewOnly ? 360 : 1080;
  const fps = previewOnly ? 15 : 30;
  const bitrate = previewOnly ? 1_500_000 : 12_000_000;

  const started = await window.presenterAPI.scrcpyStartCamera({
    serial: parsed.serial,
    cameraId: parsed.cameraId,
    width,
    height,
    fps,
    bitrate
  });

  const wsUrl = `ws://127.0.0.1:${port}${started.wsPath}`;
  const ws = new WebSocket(wsUrl);
  ws.binaryType = 'arraybuffer';

  let closed = false;
  let writer: WritableStreamDefaultWriter<VideoFrame> | null = null;
  let canvasFallback: HTMLCanvasElement | null = null;
  let canvasCtx: CanvasRenderingContext2D | null = null;
  let outputTrack: MediaStreamTrack;
  let outputStream: MediaStream;

  const TrackGen = (
    window as unknown as {
      MediaStreamTrackGenerator?: new (init: { kind: 'video' }) => MediaStreamTrackGeneratorLike;
    }
  ).MediaStreamTrackGenerator;

  if (TrackGen) {
    const generator = new TrackGen({ kind: 'video' });
    writer = generator.writable.getWriter();
    outputTrack = generator;
    outputStream = new MediaStream([generator]);
  } else {
    canvasFallback = document.createElement('canvas');
    canvasFallback.width = started.width;
    canvasFallback.height = started.height;
    canvasCtx = canvasFallback.getContext('2d');
    outputStream = canvasFallback.captureStream(fps);
    outputTrack = outputStream.getVideoTracks()[0];
  }

  let configPacket: Uint8Array | null = null;
  let decoderConfigured = false;
  let seenKeyFrame = false;

  const decoder = new VideoDecoder({
    output: (frame) => {
      if (closed) {
        frame.close();
        return;
      }
      if (writer) {
        writer.write(frame).catch(() => {
          try {
            frame.close();
          } catch {
            // Ignore
          }
        });
      } else if (canvasFallback && canvasCtx) {
        if (
          canvasFallback.width !== frame.displayWidth ||
          canvasFallback.height !== frame.displayHeight
        ) {
          canvasFallback.width = frame.displayWidth;
          canvasFallback.height = frame.displayHeight;
        }
        canvasCtx.drawImage(frame, 0, 0);
        frame.close();
      } else {
        frame.close();
      }
    },
    error: (err) => {
      console.warn('Scrcpy VideoDecoder error:', err);
      cleanup();
    }
  });

  const cleanup = () => {
    if (closed) return;
    closed = true;
    try {
      ws.close();
    } catch {
      // Ignore
    }
    try {
      if (decoder.state !== 'closed') {
        decoder.close();
      }
    } catch {
      // Ignore
    }
    try {
      void writer?.close();
    } catch {
      // Ignore
    }
    void window.presenterAPI?.scrcpyStopCamera(started.streamId);
  };

  // Hook track.stop() so OperatorConsole's standard `stream.getTracks().forEach(t => t.stop())`
  // cleanly tears down the WebSocket, VideoDecoder, and ADB stream.
  const origStop = outputTrack.stop.bind(outputTrack);
  outputTrack.stop = () => {
    cleanup();
    origStop();
  };

  ws.onmessage = (event) => {
    if (closed || !(event.data instanceof ArrayBuffer)) return;
    const buf = new Uint8Array(event.data);
    if (buf.byteLength < 18) return;

    const view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
    const flags = buf[0];
    const isConfig = (flags & 1) !== 0;
    const isKeyFrame = (flags & 2) !== 0;
    const ptsUs = Number(view.getBigUint64(1, false));
    const payload = buf.subarray(17);

    if (isConfig) {
      configPacket = payload;
      const codec = extractAvcCodecFromAnnexB(payload);
      try {
        decoder.configure({
          codec,
          optimizeForLatency: true
        });
        decoderConfigured = true;
        seenKeyFrame = false;
      } catch (err) {
        console.warn('Failed to configure Scrcpy VideoDecoder:', err);
      }
      return;
    }

    if (!decoderConfigured) {
      // If a keyframe arrives before config, fallback-configure with Baseline
      if (!isKeyFrame) return;
      try {
        decoder.configure({
          codec: extractAvcCodecFromAnnexB(payload),
          optimizeForLatency: true
        });
        decoderConfigured = true;
      } catch (err) {
        console.warn('Failed fallback Scrcpy VideoDecoder configure:', err);
        cleanup();
        return;
      }
    }

    if (!isKeyFrame && !seenKeyFrame) {
      // WebCodecs requires the first chunk after configure() to be a keyframe.
      return;
    }

    let chunkData = payload;
    if (isKeyFrame && configPacket) {
      // Prepend SPS/PPS config in-band on keyframes for Annex B decoding.
      const combined = new Uint8Array(configPacket.length + payload.length);
      combined.set(configPacket, 0);
      combined.set(payload, configPacket.length);
      chunkData = combined;
      seenKeyFrame = true;
    } else if (isKeyFrame) {
      seenKeyFrame = true;
    }

    try {
      decoder.decode(
        new EncodedVideoChunk({
          type: isKeyFrame ? 'key' : 'delta',
          timestamp: ptsUs,
          data: chunkData
        })
      );
    } catch {
      // Wait for next keyframe if decoder needs recovery
      seenKeyFrame = false;
    }
  };

  ws.onerror = () => {
    cleanup();
  };

  ws.onclose = () => {
    if (!closed) {
      cleanup();
    }
  };

  // Wait until the WebSocket opens before returning the MediaStream.
  await new Promise<void>((resolve, reject) => {
    if (ws.readyState === WebSocket.OPEN) {
      resolve();
      return;
    }
    const timer = setTimeout(() => {
      cleanup();
      reject(new Error('Timed out connecting to Scrcpy WebSocket stream.'));
    }, 6000);
    ws.addEventListener(
      'open',
      () => {
        clearTimeout(timer);
        resolve();
      },
      { once: true }
    );
    ws.addEventListener(
      'error',
      () => {
        clearTimeout(timer);
        reject(new Error('Failed to connect to Scrcpy WebSocket stream.'));
      },
      { once: true }
    );
  });

  return outputStream;
}
