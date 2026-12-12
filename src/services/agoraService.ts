import AgoraRTC, {
  IAgoraRTCClient,
  IAgoraRTCRemoteUser,
  ICameraVideoTrack,
  IMicrophoneAudioTrack,
  IRemoteAudioTrack,
  IRemoteVideoTrack,
} from 'agora-rtc-sdk-ng';
import { requestAgoraRtcToken } from './permissionsApi';
import { toAgoraUid } from '../utils/agoraUid';

AgoraRTC.setLogLevel(4); // suppress internal SDK console.error spam; handled cleanly via try/catch and RtcStatusSnapshot

function isPermissionDeniedError(err: unknown): boolean {
  if (!err || typeof err !== 'object') {
    return typeof err === 'string' && /permission|notallowed/i.test(err);
  }
  const e = err as { name?: string; code?: string; message?: string };
  return (
    e.name === 'NotAllowedError' ||
    e.name === 'PermissionDeniedError' ||
    e.code === 'PERMISSION_DENIED' ||
    /permission|notallowed/i.test(e.message || '')
  );
}


export type RtcConnectionStatus =
  | 'disconnected'
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'unconfigured'
  | 'error';

export interface RtcStatusSnapshot {
  status: RtcConnectionStatus;
  channelName: string | null;
  role: 'publisher' | 'subscriber';
  networkQuality: number; // 0 unknown, 1 excellent .. 5 poor
  remoteCount: number;
  hostRemoteVideoActive?: boolean;
  qualityMode: 'HD' | 'Auto';
  localPreviewActive?: boolean;
  cameraOn?: boolean;
  micMuted?: boolean;
  speakerMuted?: boolean;
  autoplayBlocked?: boolean;
  facingMode?: 'user' | 'environment';
  permissionDenied?: boolean;
  errorMessage?: string;
}

type ActiveSpeakersCallback = (speakingAgoraUids: number[]) => void;

class VidMateAgoraController {
  private liveClient: IAgoraRTCClient | null = null;
  private roomClient: IAgoraRTCClient | null = null;

  private liveChannel: string | null = null;
  private liveResourceId: string | null = null;
  private roomChannel: string | null = null;
  private roomResourceId: string | null = null;

  private roomJoinSeq = 0;
  private liveJoinSeq = 0;

  private localVideoTrack: ICameraVideoTrack | null = null;
  private localAudioTrack: IMicrophoneAudioTrack | null = null;

  private liveVideoContainer: HTMLElement | null = null;
  private liveGuestSelfContainer: HTMLElement | null = null;
  private liveGuestContainers = new Map<number, HTMLElement>();
  private liveQualityMode: 'HD' | 'Auto' = 'HD';
  private canPublishLive = false;
  private liveIsHost = false;
  private liveHostAgoraUid: number | null = null;
  private liveCameraOn = true;
  private liveMicEnabled = true;
  private liveSpeakerMuted = false;
  private localPreviewStream: MediaStream | null = null;
  private localPreviewVideoEl: HTMLVideoElement | null = null;
  private localNativeAudioStream: MediaStream | null = null;
  private activeDeviceId: string | null = null;

  private roomLocalAudioTrack: IMicrophoneAudioTrack | null = null;
  private roomNativeAudioStream: MediaStream | null = null;
  private roomRemoteAudioTracks = new Map<string, IRemoteAudioTrack>();
  private roomCanSpeak = false;
  private roomMicMuted = false;
  private roomSpeakerMuted = false;
  private roomLocalUserId: string | null = null;
  private roomLocalAgoraUid: number | null = null;
  private roomStatusCallback?: (snapshot: RtcStatusSnapshot) => void;
  private liveStatusCallback?: (snapshot: RtcStatusSnapshot) => void;

  private liveRemoteVideoTracks = new Map<string, IRemoteVideoTrack>();
  private liveRemoteAudioTracks = new Map<string, IRemoteAudioTrack>();

  private currentSpeakerVolume = 100;
  private facingMode: 'user' | 'environment' = 'user';
  private autoplayBlocked = false;
  private autoplayGestureHooked = false;

  // Active speaker tracking (Agora volume-indicator + local mic analyser)
  private speakerCallbacks = new Set<ActiveSpeakersCallback>();
  private activeSpeakersLastSeen = new Map<number, number>();
  private speakerSweepTimer: number | null = null;
  private localAnalyserCtx: AudioContext | null = null;
  private localAnalyserTimer: number | null = null;

  constructor() {
    if (typeof window !== 'undefined') {
      AgoraRTC.onAudioAutoplayFailed = () => {
        this.autoplayBlocked = true;
        this.emitRoomSnapshot({ autoplayBlocked: true });
        this.emitLiveSnapshot({ autoplayBlocked: true });
        this.hookAutoplayResumeGesture();
      };
    }
  }

  private hookAutoplayResumeGesture(): void {
    if (this.autoplayGestureHooked || typeof window === 'undefined') return;
    this.autoplayGestureHooked = true;
    const handler = () => {
      this.autoplayGestureHooked = false;
      window.removeEventListener('pointerdown', handler);
      window.removeEventListener('keydown', handler);
      void this.resumeAudioPlayback();
    };
    window.addEventListener('pointerdown', handler, { once: true });
    window.addEventListener('keydown', handler, { once: true });
  }

  public async resumeAudioPlayback(): Promise<void> {
    this.autoplayBlocked = false;
    const roomVol = this.roomSpeakerMuted ? 0 : this.currentSpeakerVolume;
    this.roomRemoteAudioTracks.forEach((track) => {
      try {
        track.setVolume(roomVol);
        track.play();
      } catch {
        // ignore
      }
    });
    const liveVol = this.liveSpeakerMuted ? 0 : this.currentSpeakerVolume;
    this.liveRemoteAudioTracks.forEach((track) => {
      try {
        track.setVolume(liveVol);
        track.play();
      } catch {
        // ignore
      }
    });
    if (this.localAnalyserCtx && this.localAnalyserCtx.state === 'suspended') {
      await this.localAnalyserCtx.resume().catch(() => {});
    }
    this.emitRoomSnapshot({ autoplayBlocked: false });
    this.emitLiveSnapshot({ autoplayBlocked: false });
  }

  private emitRoomSnapshot(partial: Partial<RtcStatusSnapshot>): void {
    if (!this.roomStatusCallback) return;
    this.roomStatusCallback({
      status: this.roomClient ? 'connected' : 'disconnected',
      channelName: this.roomChannel,
      role: this.roomCanSpeak ? 'publisher' : 'subscriber',
      networkQuality: 1,
      remoteCount: this.roomRemoteAudioTracks.size,
      qualityMode: 'Auto',
      micMuted: this.roomMicMuted,
      speakerMuted: this.roomSpeakerMuted,
      autoplayBlocked: this.autoplayBlocked,
      ...partial,
    });
  }

  private emitLiveSnapshot(partial: Partial<RtcStatusSnapshot>): void {
    if (!this.liveStatusCallback) return;
    this.liveStatusCallback({
      status: this.liveClient ? 'connected' : 'disconnected',
      channelName: this.liveChannel,
      role: this.canPublishLive ? 'publisher' : 'subscriber',
      networkQuality: 1,
      remoteCount: this.liveRemoteVideoTracks.size,
      hostRemoteVideoActive:
        this.liveHostAgoraUid !== null
          ? this.liveRemoteVideoTracks.has(String(this.liveHostAgoraUid))
          : this.liveRemoteVideoTracks.size > 0,
      qualityMode: this.liveQualityMode,
      localPreviewActive: Boolean(this.localVideoTrack || this.localPreviewStream),
      cameraOn: this.liveCameraOn,
      micMuted: !this.liveMicEnabled,
      speakerMuted: this.liveSpeakerMuted,
      autoplayBlocked: this.autoplayBlocked,
      facingMode: this.facingMode,
      ...partial,
    });
  }

  public subscribeActiveSpeakers(cb: ActiveSpeakersCallback): () => void {
    this.speakerCallbacks.add(cb);
    cb(Array.from(this.activeSpeakersLastSeen.keys()));
    return () => {
      this.speakerCallbacks.delete(cb);
    };
  }

  private notifyActiveSpeakers(): void {
    const uids = Array.from(this.activeSpeakersLastSeen.keys());
    this.speakerCallbacks.forEach((cb) => cb(uids));
  }

  private startSpeakerSweep(): void {
    if (typeof window === 'undefined' || this.speakerSweepTimer !== null) return;
    this.speakerSweepTimer = window.setInterval(() => {
      const now = Date.now();
      let changed = false;
      this.activeSpeakersLastSeen.forEach((ts, uid) => {
        if (now - ts > 650) {
          this.activeSpeakersLastSeen.delete(uid);
          changed = true;
        }
      });
      if (this.roomMicMuted && this.roomLocalAgoraUid !== null) {
        if (this.activeSpeakersLastSeen.delete(this.roomLocalAgoraUid)) {
          changed = true;
        }
      }
      if (changed) {
        this.notifyActiveSpeakers();
      }
    }, 220);
  }

  private stopSpeakerTracking(): void {
    if (this.speakerSweepTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.speakerSweepTimer);
      this.speakerSweepTimer = null;
    }
    this.stopLocalMicAnalyser();
    if (this.activeSpeakersLastSeen.size > 0) {
      this.activeSpeakersLastSeen.clear();
      this.notifyActiveSpeakers();
    }
  }

  private stopLocalMicAnalyser(): void {
    if (this.localAnalyserTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.localAnalyserTimer);
      this.localAnalyserTimer = null;
    }
    if (this.localAnalyserCtx) {
      void this.localAnalyserCtx.close().catch(() => {});
      this.localAnalyserCtx = null;
    }
  }

  private startLocalMicAnalyser(trackOrStream: IMicrophoneAudioTrack | MediaStream | null): void {
    this.stopLocalMicAnalyser();
    if (!trackOrStream || typeof window === 'undefined') return;
    try {
      const mediaTrack =
        trackOrStream instanceof MediaStream
          ? trackOrStream.getAudioTracks()[0]
          : trackOrStream.getMediaStreamTrack?.();
      if (!mediaTrack) return;
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      const ctx = new AudioCtx();
      const source = ctx.createMediaStreamSource(new MediaStream([mediaTrack]));
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      const data = new Uint8Array(analyser.frequencyBinCount);

      this.localAnalyserCtx = ctx;
      this.startSpeakerSweep();

      this.localAnalyserTimer = window.setInterval(() => {
        if (this.roomMicMuted || !this.roomCanSpeak || this.roomLocalAgoraUid === null) {
          if (this.roomLocalAgoraUid !== null && this.activeSpeakersLastSeen.delete(this.roomLocalAgoraUid)) {
            this.notifyActiveSpeakers();
          }
          return;
        }
        analyser.getByteFrequencyData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i += 1) {
          sum += data[i];
        }
        const avg = sum / data.length;
        if (avg > 8) {
          const had = this.activeSpeakersLastSeen.has(this.roomLocalAgoraUid);
          this.activeSpeakersLastSeen.set(this.roomLocalAgoraUid, Date.now());
          if (!had) this.notifyActiveSpeakers();
        }
      }, 130);
    } catch {
      // Ignore Web Audio analyser restriction
    }
  }

  public getFacingMode(): 'user' | 'environment' {
    return this.facingMode;
  }

  public isLocalCameraActive(): boolean {
    return Boolean(this.localVideoTrack || this.localPreviewStream);
  }

  private stopNativeMicCapture(): void {
    if (this.localNativeAudioStream) {
      this.localNativeAudioStream.getTracks().forEach((t) => {
        try {
          t.stop();
        } catch {
          // ignore
        }
      });
      this.localNativeAudioStream = null;
    }
  }

  private async startNativeMicCapture(): Promise<{
    ok: boolean;
    permissionDenied?: boolean;
    error?: string;
  }> {
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.getUserMedia !== 'function'
    ) {
      return { ok: false, error: 'Microphone capture is unavailable in this browser.' };
    }
    if (this.localNativeAudioStream) {
      const tracks = this.localNativeAudioStream.getAudioTracks();
      if (tracks.some((t) => t.readyState === 'live')) {
        tracks.forEach((t) => {
          t.enabled = this.liveMicEnabled;
        });
        return { ok: true };
      }
      this.stopNativeMicCapture();
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
        video: false,
      });
      stream.getAudioTracks().forEach((t) => {
        t.enabled = this.liveMicEnabled;
      });
      this.localNativeAudioStream = stream;
      return { ok: true };
    } catch (err) {
      const denied = isPermissionDeniedError(err);
      return {
        ok: false,
        permissionDenied: denied,
        error: denied
          ? 'Microphone permission denied. Allow microphone access in browser settings.'
          : err instanceof Error
          ? err.message
          : 'Unable to access microphone.',
      };
    }
  }

  private stopRoomNativeMicCapture(): void {
    if (this.roomNativeAudioStream) {
      this.roomNativeAudioStream.getTracks().forEach((t) => {
        try {
          t.stop();
        } catch {
          // ignore
        }
      });
      this.roomNativeAudioStream = null;
    }
  }

  private async startRoomNativeMicCapture(): Promise<{
    ok: boolean;
    permissionDenied?: boolean;
    error?: string;
  }> {
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.getUserMedia !== 'function'
    ) {
      return { ok: false, error: 'Microphone capture is unavailable in this browser.' };
    }
    if (this.roomNativeAudioStream) {
      const tracks = this.roomNativeAudioStream.getAudioTracks();
      if (tracks.some((t) => t.readyState === 'live')) {
        tracks.forEach((t) => {
          t.enabled = !this.roomMicMuted;
        });
        return { ok: true };
      }
      this.stopRoomNativeMicCapture();
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
        video: false,
      });
      stream.getAudioTracks().forEach((t) => {
        t.enabled = !this.roomMicMuted;
      });
      this.roomNativeAudioStream = stream;
      this.startLocalMicAnalyser(stream);
      return { ok: true };
    } catch (err) {
      const denied = isPermissionDeniedError(err);
      return {
        ok: false,
        permissionDenied: denied,
        error: denied
          ? 'Microphone permission denied. Allow microphone access in browser settings.'
          : err instanceof Error
          ? err.message
          : 'Unable to access microphone.',
      };
    }
  }

  private stopNativeCameraPreview(): void {
    if (this.localPreviewStream) {
      this.localPreviewStream.getTracks().forEach((t) => {
        try {
          t.stop();
        } catch {
          // ignore
        }
      });
      this.localPreviewStream = null;
    }
    if (this.localPreviewVideoEl) {
      try {
        this.localPreviewVideoEl.pause();
        this.localPreviewVideoEl.srcObject = null;
        this.localPreviewVideoEl.remove();
      } catch {
        // ignore
      }
      this.localPreviewVideoEl = null;
    }
  }

  private getLocalVideoTargetContainer(): HTMLElement | null {
    if (!this.liveIsHost && this.liveGuestSelfContainer) {
      return this.liveGuestSelfContainer;
    }
    return this.liveVideoContainer;
  }

  private mountNativePreviewElement(): void {
    const target = this.getLocalVideoTargetContainer();
    if (!target || !this.localPreviewStream || !this.liveCameraOn) {
      return;
    }
    if (!this.localPreviewVideoEl) {
      const videoEl = document.createElement('video');
      videoEl.autoplay = true;
      videoEl.playsInline = true;
      videoEl.muted = true;
      videoEl.className = 'w-full h-full object-cover';
      this.localPreviewVideoEl = videoEl;
    }
    this.localPreviewVideoEl.srcObject = this.localPreviewStream;
    this.localPreviewVideoEl.style.transform =
      this.facingMode === 'user' ? 'scaleX(-1)' : 'none';

    if (this.localPreviewVideoEl.parentElement !== target) {
      target.innerHTML = '';
      target.appendChild(this.localPreviewVideoEl);
    }
    void this.localPreviewVideoEl.play().catch(() => {});
  }

  private getCurrentActiveVideoDeviceId(): string | undefined {
    try {
      const settings = this.localVideoTrack?.getMediaStreamTrack?.()?.getSettings?.();
      if (settings?.deviceId) return settings.deviceId;
    } catch {
      // ignore
    }
    try {
      const settings = this.localPreviewStream?.getVideoTracks?.()[0]?.getSettings?.();
      if (settings?.deviceId) return settings.deviceId;
    } catch {
      // ignore
    }
    return this.activeDeviceId || undefined;
  }

  private async pickCameraDeviceId(
    targetFacing: 'user' | 'environment'
  ): Promise<{ deviceId?: string; deviceCount: number }> {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.enumerateDevices) {
      return { deviceCount: 0 };
    }
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const videoInputs = devices.filter((d) => d.kind === 'videoinput');
      // On single-slot mobile drivers, return undefined deviceId so facingMode constraints switch lenses
      if (videoInputs.length <= 1) {
        return { deviceCount: videoInputs.length };
      }

      const currentId = this.getCurrentActiveVideoDeviceId();
      const rearRegex = /back|rear|environment|world|wide|ultra/i;
      const frontRegex = /front|user|face|selfie/i;
      const matcher = targetFacing === 'environment' ? rearRegex : frontRegex;

      const labeledMatch = videoInputs.find(
        (d) => d.deviceId && d.deviceId !== currentId && matcher.test(d.label || '')
      );
      if (labeledMatch) {
        return { deviceId: labeledMatch.deviceId, deviceCount: videoInputs.length };
      }

      const currentIdx = videoInputs.findIndex((d) => d.deviceId === currentId);
      if (currentIdx >= 0) {
        const nextCam = videoInputs[(currentIdx + 1) % videoInputs.length];
        if (nextCam?.deviceId && nextCam.deviceId !== currentId) {
          return { deviceId: nextCam.deviceId, deviceCount: videoInputs.length };
        }
      }

      const otherDevice = videoInputs.find((d) => d.deviceId && d.deviceId !== currentId);
      if (otherDevice) {
        return { deviceId: otherDevice.deviceId, deviceCount: videoInputs.length };
      }

      return { deviceCount: videoInputs.length };
    } catch {
      return { deviceCount: 0 };
    }
  }

  private async startNativeCameraPreview(preferFacingSwitch = false): Promise<{
    ok: boolean;
    permissionDenied?: boolean;
    switchedHardware?: boolean;
    error?: string;
  }> {
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.getUserMedia !== 'function'
    ) {
      return { ok: false, error: 'Camera capture is unavailable in this browser environment.' };
    }

    const prevDeviceId = this.getCurrentActiveVideoDeviceId();

    // Release previous track FIRST before opening next lens (critical on mobile iOS/Android)
    this.stopNativeCameraPreview();

    const { deviceId, deviceCount } = await this.pickCameraDeviceId(this.facingMode);
    const tryConstraints: MediaStreamConstraints[] = [];

    if (deviceId && (!preferFacingSwitch || deviceCount > 1)) {
      tryConstraints.push({
        video: { deviceId: { exact: deviceId }, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
    }
    tryConstraints.push({
      video: { facingMode: { exact: this.facingMode }, width: { ideal: 1280 }, height: { ideal: 720 } },
      audio: false,
    });
    tryConstraints.push({
      video: { facingMode: { ideal: this.facingMode }, width: { ideal: 1280 }, height: { ideal: 720 } },
      audio: false,
    });
    tryConstraints.push({ video: true, audio: false });

    let stream: MediaStream | null = null;
    let lastError = 'Camera permission denied or no camera detected.';
    let permissionDenied = false;

    for (const constraints of tryConstraints) {
      try {
        stream = await navigator.mediaDevices.getUserMedia(constraints);
        break;
      } catch (err) {
        if (isPermissionDeniedError(err)) {
          permissionDenied = true;
          lastError = 'Camera permission denied. Allow camera access in your browser and tap Retry.';
          break;
        }
        lastError = err instanceof Error ? err.message : lastError;
      }
    }

    if (!stream) {
      return { ok: false, permissionDenied, error: lastError };
    }

    let switchedHardware = false;
    const activeTrack = stream.getVideoTracks()[0];
    if (activeTrack) {
      const settings = activeTrack.getSettings();
      if (settings.deviceId) {
        if (prevDeviceId && settings.deviceId !== prevDeviceId) {
          switchedHardware = true;
        }
        this.activeDeviceId = settings.deviceId;
      }
      if (settings.facingMode === this.facingMode) {
        switchedHardware = true;
      }
    }

    this.localPreviewStream = stream;
    this.mountNativePreviewElement();
    return { ok: true, switchedHardware };
  }

  private playRemoteLiveVideoTrack(agoraUid: number, track: IRemoteVideoTrack): void {
    const guestContainer = this.liveGuestContainers.get(agoraUid);
    if (guestContainer && agoraUid !== this.liveHostAgoraUid) {
      try {
        track.play(guestContainer, { fit: 'cover' });
        return;
      } catch {
        // ignore
      }
    }
    if (this.liveVideoContainer && !this.liveIsHost) {
      if (this.liveHostAgoraUid === null || agoraUid === this.liveHostAgoraUid) {
        try {
          track.play(this.liveVideoContainer, { fit: 'cover' });
        } catch {
          // ignore
        }
      }
    }
  }

  public attachVideoContainer(container: HTMLElement | null): void {
    this.liveVideoContainer = container;
    if (!container) return;
    if (this.liveIsHost) {
      if (this.localVideoTrack && this.liveCameraOn) {
        try {
          this.localVideoTrack.play(container, { mirror: this.facingMode === 'user', fit: 'cover' });
        } catch {
          // ignore
        }
        return;
      }
      if (this.localPreviewStream && this.liveCameraOn) {
        this.mountNativePreviewElement();
        return;
      }
    }
    if (!this.liveIsHost && this.liveRemoteVideoTracks.size > 0) {
      const hostKey =
        this.liveHostAgoraUid !== null ? String(this.liveHostAgoraUid) : undefined;
      const hostTrack = hostKey
        ? this.liveRemoteVideoTracks.get(hostKey)
        : this.liveRemoteVideoTracks.values().next().value;
      if (hostTrack) {
        try {
          hostTrack.play(container, { fit: 'cover' });
        } catch {
          // ignore
        }
        return;
      }
    }
    if (!this.liveIsHost && !this.liveGuestSelfContainer) {
      if (this.localVideoTrack && this.liveCameraOn) {
        try {
          this.localVideoTrack.play(container, { mirror: this.facingMode === 'user', fit: 'cover' });
        } catch {
          // ignore
        }
      } else if (this.localPreviewStream && this.liveCameraOn) {
        this.mountNativePreviewElement();
      }
    }
  }

  public attachLiveGuestSelfContainer(container: HTMLElement | null): void {
    this.liveGuestSelfContainer = container;
    if (!container || this.liveIsHost || !this.liveCameraOn) return;
    if (this.localVideoTrack) {
      try {
        this.localVideoTrack.play(container, { mirror: this.facingMode === 'user', fit: 'cover' });
      } catch {
        // ignore
      }
    } else if (this.localPreviewStream) {
      this.mountNativePreviewElement();
    }
  }

  public attachLiveGuestContainer(userId: string, container: HTMLElement | null): void {
    const uid = toAgoraUid(userId);
    if (!container) {
      this.liveGuestContainers.delete(uid);
      return;
    }
    this.liveGuestContainers.set(uid, container);
    const track = this.liveRemoteVideoTracks.get(String(uid));
    if (track) {
      try {
        track.play(container, { fit: 'cover' });
      } catch {
        // ignore
      }
    }
  }

  // Ensure Strict Channel Isolation: Leaving any active Audio Room increments join generation & closes all tracks
  public async leaveAudioRoom(): Promise<void> {
    this.roomJoinSeq += 1;
    this.stopSpeakerTracking();
    this.stopRoomNativeMicCapture();

    if (this.roomLocalAudioTrack) {
      try {
        this.roomLocalAudioTrack.stop();
        this.roomLocalAudioTrack.close();
      } catch {
        // ignore
      }
      this.roomLocalAudioTrack = null;
    }

    this.roomRemoteAudioTracks.forEach((track) => {
      try {
        track.stop();
      } catch {
        // ignore
      }
    });
    this.roomRemoteAudioTracks.clear();

    if (this.roomClient) {
      const clientToClose = this.roomClient;
      this.roomClient = null;
      try {
        clientToClose.removeAllListeners();
        await clientToClose.leave();
      } catch {
        // ignore
      }
    }
    this.roomChannel = null;
    this.roomResourceId = null;
    this.roomCanSpeak = false;
    this.roomMicMuted = false;
    this.roomLocalUserId = null;
    this.roomLocalAgoraUid = null;
  }

  private async subscribeRoomRemoteUser(
    client: IAgoraRTCClient,
    remoteUser: IAgoraRTCRemoteUser,
    channelName: string,
    mySeq: number
  ): Promise<void> {
    if (mySeq !== this.roomJoinSeq || this.roomChannel !== channelName) return;
    try {
      await client.subscribe(remoteUser, 'audio');
      if (mySeq !== this.roomJoinSeq || this.roomChannel !== channelName) {
        remoteUser.audioTrack?.stop();
        return;
      }
      if (remoteUser.audioTrack) {
        remoteUser.audioTrack.setVolume(
          this.roomSpeakerMuted ? 0 : this.currentSpeakerVolume
        );
        remoteUser.audioTrack.play();
        this.roomRemoteAudioTracks.set(String(remoteUser.uid), remoteUser.audioTrack);
        this.emitRoomSnapshot({ status: 'connected', remoteCount: this.roomRemoteAudioTracks.size });
      }
    } catch {
      // ignore failed single remote subscribe
    }
  }

  public async joinAudioRoom(params: {
    roomId: string;
    roomCode: string;
    userId?: string;
    canSpeak: boolean;
    onStatusChange?: (snapshot: RtcStatusSnapshot) => void;
  }): Promise<RtcStatusSnapshot> {
    // Guarantee zero cross-leakage from Live Video or a previous Audio Room
    await this.leaveVideoLive();
    await this.leaveAudioRoom();

    const mySeq = ++this.roomJoinSeq;
    const channelName = `room_${params.roomCode || params.roomId}`.replace(/[^a-zA-Z0-9_-]/g, '_');
    this.roomChannel = channelName;
    this.roomResourceId = params.roomId;
    this.roomCanSpeak = params.canSpeak;
    this.roomLocalUserId = params.userId || null;
    this.roomLocalAgoraUid = params.userId ? toAgoraUid(params.userId) : null;
    this.roomStatusCallback = params.onStatusChange;

    const emit = (partial: Partial<RtcStatusSnapshot>): RtcStatusSnapshot => {
      const snap: RtcStatusSnapshot = {
        status: 'disconnected',
        channelName,
        role: this.roomCanSpeak ? 'publisher' : 'subscriber',
        networkQuality: 1,
        remoteCount: this.roomRemoteAudioTracks.size,
        qualityMode: 'Auto',
        micMuted: this.roomMicMuted,
        speakerMuted: this.roomSpeakerMuted,
        autoplayBlocked: this.autoplayBlocked,
        ...partial,
      };
      params.onStatusChange?.(snap);
      return snap;
    };

    emit({ status: 'connecting' });

    const tokenRes = await requestAgoraRtcToken({
      channelName,
      channelType: 'room',
      resourceId: params.roomId,
      requestedRole: params.canSpeak ? 'publisher' : 'subscriber',
    });

    if (mySeq !== this.roomJoinSeq) {
      return emit({ status: 'disconnected' });
    }

    if (!tokenRes.ok) {
      const tokenErr = tokenRes as Extract<typeof tokenRes, { ok: false }>;
      let permissionDenied = false;
      let micError = tokenErr.error;
      if (this.roomCanSpeak) {
        const nativeMic = await this.startRoomNativeMicCapture();
        if (mySeq !== this.roomJoinSeq) {
          this.stopRoomNativeMicCapture();
          return emit({ status: 'disconnected' });
        }
        permissionDenied = Boolean(nativeMic.permissionDenied);
        if (!nativeMic.ok && nativeMic.error) {
          micError = nativeMic.error;
        }
      }
      return emit({
        status: tokenErr.unconfigured ? 'unconfigured' : 'error',
        permissionDenied,
        errorMessage: micError,
      });
    }

    try {
      const client = AgoraRTC.createClient({ mode: 'live', codec: 'vp8' });
      this.roomClient = client;
      this.roomLocalAgoraUid = tokenRes.uid;
      this.startSpeakerSweep();

      await client.setClientRole(tokenRes.role === 'publisher' ? 'host' : 'audience');
      if (mySeq !== this.roomJoinSeq) {
        client.removeAllListeners();
        await client.leave().catch(() => {});
        return emit({ status: 'disconnected' });
      }

      try {
        client.enableAudioVolumeIndicator();
      } catch {
        // ignore if unsupported in mocked env
      }

      client.on('volume-indicator', (volumes) => {
        if (mySeq !== this.roomJoinSeq || this.roomChannel !== channelName) return;
        const now = Date.now();
        let changed = false;
        for (const v of volumes) {
          const rawUid = Number(v.uid);
          const mappedUid = rawUid === 0 && this.roomLocalAgoraUid ? this.roomLocalAgoraUid : rawUid;
          const isLocal = mappedUid === this.roomLocalAgoraUid;
          if (isLocal && (this.roomMicMuted || !this.roomCanSpeak)) {
            if (this.activeSpeakersLastSeen.delete(mappedUid)) changed = true;
            continue;
          }
          if (v.level >= 3) {
            if (!this.activeSpeakersLastSeen.has(mappedUid)) changed = true;
            this.activeSpeakersLastSeen.set(mappedUid, now);
          } else if (v.level === 0) {
            if (this.activeSpeakersLastSeen.delete(mappedUid)) changed = true;
          }
        }
        if (changed) {
          this.notifyActiveSpeakers();
        }
      });

      client.on('network-quality', (stats) => {
        if (mySeq !== this.roomJoinSeq) return;
        emit({
          status: 'connected',
          networkQuality: Math.max(1, stats.downlinkNetworkQuality || 1),
        });
      });

      client.on('connection-state-change', (cur) => {
        if (mySeq !== this.roomJoinSeq) return;
        if (cur === 'RECONNECTING') emit({ status: 'reconnecting' });
        if (cur === 'CONNECTED') emit({ status: 'connected' });
        if (cur === 'DISCONNECTED') emit({ status: 'disconnected' });
      });

      client.on('token-privilege-will-expire', async () => {
        if (mySeq !== this.roomJoinSeq || this.roomClient !== client || !this.roomResourceId) return;
        const renewed = await requestAgoraRtcToken({
          channelName,
          channelType: 'room',
          resourceId: this.roomResourceId,
          requestedRole: this.roomCanSpeak ? 'publisher' : 'subscriber',
        });
        if (renewed.ok && mySeq === this.roomJoinSeq && this.roomClient === client) {
          await client.renewToken(renewed.token).catch(() => {});
        }
      });

      client.on('user-published', async (remoteUser, mediaType) => {
        if (mySeq !== this.roomJoinSeq || this.roomChannel !== channelName) return;
        if (mediaType === 'audio') {
          await this.subscribeRoomRemoteUser(client, remoteUser, channelName, mySeq);
        }
      });

      client.on('user-unpublished', (remoteUser) => {
        if (mySeq !== this.roomJoinSeq) return;
        const key = String(remoteUser.uid);
        this.roomRemoteAudioTracks.get(key)?.stop();
        this.roomRemoteAudioTracks.delete(key);
        this.activeSpeakersLastSeen.delete(Number(remoteUser.uid));
        this.notifyActiveSpeakers();
        emit({ status: 'connected', remoteCount: this.roomRemoteAudioTracks.size });
      });

      client.on('user-left', (remoteUser) => {
        if (mySeq !== this.roomJoinSeq) return;
        const key = String(remoteUser.uid);
        this.roomRemoteAudioTracks.get(key)?.stop();
        this.roomRemoteAudioTracks.delete(key);
        this.activeSpeakersLastSeen.delete(Number(remoteUser.uid));
        this.notifyActiveSpeakers();
        emit({ status: 'connected', remoteCount: this.roomRemoteAudioTracks.size });
      });

      await client.join(tokenRes.appId, channelName, tokenRes.token, tokenRes.uid);
      if (mySeq !== this.roomJoinSeq) {
        client.removeAllListeners();
        await client.leave().catch(() => {});
        return emit({ status: 'disconnected' });
      }

      // Subscribe to any remote speakers already active when joining
      for (const existingUser of client.remoteUsers) {
        if (existingUser.hasAudio) {
          void this.subscribeRoomRemoteUser(client, existingUser, channelName, mySeq);
        }
      }

      let permissionDenied = false;
      let micError: string | undefined;

      // Re-check this.roomCanSpeak in case updateAudioRoomRole fired while join was awaiting
      if (this.roomCanSpeak && tokenRes.role !== 'publisher') {
        const upgrade = await this.updateAudioRoomRole(true);
        permissionDenied = Boolean(upgrade.permissionDenied);
        micError = upgrade.error;
      } else if (this.roomCanSpeak && tokenRes.role === 'publisher') {
        const micPub = await this.publishRoomMicrophone(client, mySeq);
        permissionDenied = micPub.permissionDenied;
        micError = micPub.error;
      }

      return emit({
        status: 'connected',
        role: this.roomCanSpeak ? 'publisher' : tokenRes.role,
        permissionDenied,
        errorMessage: micError,
      });
    } catch (err) {
      return emit({
        status: 'error',
        errorMessage: err instanceof Error ? err.message : 'Unable to join Agora audio channel',
      });
    }
  }

  private async publishRoomMicrophone(
    client: IAgoraRTCClient,
    expectedSeq: number
  ): Promise<{ ok: boolean; permissionDenied: boolean; error?: string }> {
    try {
      if (this.roomLocalAudioTrack) {
        await this.roomLocalAudioTrack.setEnabled(!this.roomMicMuted).catch(() => {});
        if (!client.localTracks.includes(this.roomLocalAudioTrack)) {
          await client.publish([this.roomLocalAudioTrack]);
        }
        this.startLocalMicAnalyser(this.roomLocalAudioTrack);
        return { ok: true, permissionDenied: false };
      }
      const track = await AgoraRTC.createMicrophoneAudioTrack({
        AEC: true,
        ANS: true,
        AGC: true,
      });
      if (expectedSeq !== this.roomJoinSeq || this.roomClient !== client) {
        track.stop();
        track.close();
        return { ok: false, permissionDenied: false };
      }
      this.roomLocalAudioTrack = track;
      await track.setEnabled(!this.roomMicMuted).catch(() => {});
      await client.publish([track]);
      this.startLocalMicAnalyser(track);
      return { ok: true, permissionDenied: false };
    } catch (err) {
      const denied = isPermissionDeniedError(err);
      return {
        ok: false,
        permissionDenied: denied,
        error: denied
          ? 'Microphone permission denied. Enable microphone access in browser settings.'
          : err instanceof Error
          ? err.message
          : 'Unable to publish microphone',
      };
    }
  }

  public async updateAudioRoomRole(canSpeak: boolean): Promise<{
    ok: boolean;
    permissionDenied?: boolean;
    error?: string;
  }> {
    if (this.roomCanSpeak === canSpeak && (canSpeak ? Boolean(this.roomLocalAudioTrack) : true)) {
      return { ok: true };
    }
    this.roomCanSpeak = canSpeak;

    if (!this.roomClient || !this.roomChannel || !this.roomResourceId) {
      return { ok: false };
    }

    const client = this.roomClient;
    const mySeq = this.roomJoinSeq;

    if (!canSpeak) {
      this.stopLocalMicAnalyser();
      if (this.roomLocalAudioTrack) {
        const oldTrack = this.roomLocalAudioTrack;
        this.roomLocalAudioTrack = null;
        await client.unpublish([oldTrack]).catch(() => {});
        oldTrack.stop();
        oldTrack.close();
      }
      if (this.roomLocalAgoraUid !== null) {
        this.activeSpeakersLastSeen.delete(this.roomLocalAgoraUid);
        this.notifyActiveSpeakers();
      }
      await client.setClientRole('audience').catch(() => {});
      this.emitRoomSnapshot({ role: 'subscriber' });
      return { ok: true };
    }

    const tokenRes = await requestAgoraRtcToken({
      channelName: this.roomChannel,
      channelType: 'room',
      resourceId: this.roomResourceId,
      requestedRole: 'publisher',
    });

    if (mySeq !== this.roomJoinSeq || !tokenRes.ok || tokenRes.role !== 'publisher') {
      const tokenErr = tokenRes as Extract<typeof tokenRes, { ok: false }>;
      return {
        ok: false,
        error: tokenRes.ok ? 'Role upgrade declined' : tokenErr.error,
      };
    }

    try {
      await client.renewToken(tokenRes.token);
      await client.setClientRole('host');
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Unable to switch Agora audio role',
      };
    }
    if (mySeq !== this.roomJoinSeq) return { ok: false };

    const micPub = await this.publishRoomMicrophone(client, mySeq);
    this.emitRoomSnapshot({
      role: 'publisher',
      permissionDenied: micPub.permissionDenied,
      errorMessage: micPub.error,
    });
    return {
      ok: micPub.ok,
      permissionDenied: micPub.permissionDenied,
      error: micPub.error,
    };
  }

  public async setRoomMicMuted(muted: boolean): Promise<{
    ok: boolean;
    muted: boolean;
    permissionDenied?: boolean;
    error?: string;
  }> {
    if (this.roomMicMuted === muted && (muted || Boolean(this.roomLocalAudioTrack))) {
      return { ok: true, muted };
    }
    this.roomMicMuted = muted;

    if (muted && this.roomLocalAgoraUid !== null) {
      if (this.activeSpeakersLastSeen.delete(this.roomLocalAgoraUid)) {
        this.notifyActiveSpeakers();
      }
    }

    if (this.roomLocalAudioTrack) {
      await this.roomLocalAudioTrack.setEnabled(!muted).catch(() => {});
      this.emitRoomSnapshot({ micMuted: muted });
      return { ok: true, muted };
    }

    if (this.roomNativeAudioStream) {
      this.roomNativeAudioStream.getAudioTracks().forEach((t) => {
        t.enabled = !muted;
      });
      this.emitRoomSnapshot({ micMuted: muted });
      return { ok: true, muted };
    }

    if (!muted && this.roomClient && this.roomCanSpeak) {
      const micPub = await this.publishRoomMicrophone(this.roomClient, this.roomJoinSeq);
      this.emitRoomSnapshot({
        micMuted: !micPub.ok,
        permissionDenied: micPub.permissionDenied,
        errorMessage: micPub.error,
      });
      return {
        ok: micPub.ok,
        muted: !micPub.ok,
        permissionDenied: micPub.permissionDenied,
        error: micPub.error,
      };
    }

    if (!muted && this.roomCanSpeak) {
      const nativeMic = await this.startRoomNativeMicCapture();
      this.emitRoomSnapshot({
        micMuted: !nativeMic.ok,
        permissionDenied: nativeMic.permissionDenied,
        errorMessage: nativeMic.error,
      });
      return {
        ok: nativeMic.ok,
        muted: !nativeMic.ok,
        permissionDenied: nativeMic.permissionDenied,
        error: nativeMic.error,
      };
    }

    this.emitRoomSnapshot({ micMuted: muted });
    return { ok: true, muted };
  }

  public setRoomSpeakerMuted(muted: boolean): void {
    this.roomSpeakerMuted = muted;
    const targetVol = muted ? 0 : this.currentSpeakerVolume;
    this.roomRemoteAudioTracks.forEach((track) => {
      try {
        track.setVolume(targetVol);
        if (!muted) track.play();
      } catch {
        // ignore
      }
    });
    this.emitRoomSnapshot({ speakerMuted: muted });
  }

  public setRoomSpeakerVolume(volume: number): void {
    this.currentSpeakerVolume = Math.max(0, Math.min(100, volume));
    const effective = this.roomSpeakerMuted ? 0 : this.currentSpeakerVolume;
    this.roomRemoteAudioTracks.forEach((track) => {
      try {
        track.setVolume(effective);
      } catch {
        // ignore
      }
    });
  }

  // Video Live Streaming Channel Management
  public async leaveVideoLive(): Promise<void> {
    this.liveJoinSeq += 1;
    this.stopNativeCameraPreview();
    this.stopNativeMicCapture();

    if (this.localVideoTrack) {
      try {
        this.localVideoTrack.stop();
        this.localVideoTrack.close();
      } catch {
        // ignore
      }
      this.localVideoTrack = null;
    }
    if (this.localAudioTrack) {
      try {
        this.localAudioTrack.stop();
        this.localAudioTrack.close();
      } catch {
        // ignore
      }
      this.localAudioTrack = null;
    }

    this.liveRemoteVideoTracks.forEach((t) => {
      try {
        t.stop();
      } catch {
        // ignore
      }
    });
    this.liveRemoteVideoTracks.clear();

    this.liveRemoteAudioTracks.forEach((t) => {
      try {
        t.stop();
      } catch {
        // ignore
      }
    });
    this.liveRemoteAudioTracks.clear();

    if (this.liveClient) {
      const clientToClose = this.liveClient;
      this.liveClient = null;
      try {
        clientToClose.removeAllListeners();
        await clientToClose.leave();
      } catch {
        // ignore
      }
    }
    this.liveChannel = null;
    this.liveResourceId = null;
    this.canPublishLive = false;
    this.liveIsHost = false;
    this.liveHostAgoraUid = null;
    this.liveVideoContainer = null;
    this.liveGuestSelfContainer = null;
    this.liveGuestContainers.clear();
  }

  private async subscribeLiveRemoteUser(
    client: IAgoraRTCClient,
    remoteUser: IAgoraRTCRemoteUser,
    channelName: string,
    mySeq: number,
    mediaType: 'audio' | 'video'
  ): Promise<void> {
    if (mySeq !== this.liveJoinSeq || this.liveChannel !== channelName) return;
    try {
      await client.subscribe(remoteUser, mediaType);
      if (mySeq !== this.liveJoinSeq || this.liveChannel !== channelName) {
        remoteUser.audioTrack?.stop();
        remoteUser.videoTrack?.stop();
        return;
      }
      const key = String(remoteUser.uid);
      if (mediaType === 'video' && remoteUser.videoTrack) {
        this.liveRemoteVideoTracks.set(key, remoteUser.videoTrack);
        this.playRemoteLiveVideoTrack(Number(remoteUser.uid), remoteUser.videoTrack);
      }
      if (mediaType === 'audio' && remoteUser.audioTrack) {
        remoteUser.audioTrack.setVolume(
          this.liveSpeakerMuted ? 0 : this.currentSpeakerVolume
        );
        remoteUser.audioTrack.play();
        this.liveRemoteAudioTracks.set(key, remoteUser.audioTrack);
      }
      this.emitLiveSnapshot({
        status: 'connected',
        remoteCount: this.liveRemoteVideoTracks.size,
      });
    } catch {
      // ignore failed subscribe
    }
  }

  public async joinVideoLive(params: {
    streamId: string;
    hostId?: string;
    canPublish: boolean;
    isHost?: boolean;
    videoContainer?: HTMLElement | null;
    qualityMode?: 'HD' | 'Auto';
    onStatusChange?: (snapshot: RtcStatusSnapshot) => void;
  }): Promise<RtcStatusSnapshot> {
    // Guarantee zero audio leakage from any open Audio Room or previous Live broadcast
    await this.leaveAudioRoom();
    await this.leaveVideoLive();

    const mySeq = ++this.liveJoinSeq;
    const channelName = `live_${params.streamId}`.replace(/[^a-zA-Z0-9_-]/g, '_');
    const qualityMode = params.qualityMode || 'HD';
    this.liveVideoContainer = params.videoContainer || null;
    this.liveQualityMode = qualityMode;
    this.liveChannel = channelName;
    this.liveResourceId = params.streamId;
    this.canPublishLive = params.canPublish;
    this.liveIsHost = typeof params.isHost === 'boolean' ? params.isHost : params.canPublish;
    this.liveHostAgoraUid = params.hostId ? toAgoraUid(params.hostId) : null;
    this.liveCameraOn = true;
    this.liveMicEnabled = true;
    this.liveStatusCallback = params.onStatusChange;

    const emit = (partial: Partial<RtcStatusSnapshot>): RtcStatusSnapshot => {
      const snap: RtcStatusSnapshot = {
        status: 'disconnected',
        channelName,
        role: this.canPublishLive ? 'publisher' : 'subscriber',
        networkQuality: 1,
        remoteCount: this.liveRemoteVideoTracks.size,
        hostRemoteVideoActive:
          this.liveHostAgoraUid !== null
            ? this.liveRemoteVideoTracks.has(String(this.liveHostAgoraUid))
            : this.liveRemoteVideoTracks.size > 0,
        qualityMode,
        localPreviewActive: Boolean(this.localVideoTrack || this.localPreviewStream),
        cameraOn: this.liveCameraOn,
        micMuted: !this.liveMicEnabled,
        speakerMuted: this.liveSpeakerMuted,
        autoplayBlocked: this.autoplayBlocked,
        facingMode: this.facingMode,
        ...partial,
      };
      params.onStatusChange?.(snap);
      return snap;
    };

    emit({ status: 'connecting' });

    const tokenRes = await requestAgoraRtcToken({
      channelName,
      channelType: 'live',
      resourceId: params.streamId,
      requestedRole: params.canPublish ? 'publisher' : 'subscriber',
    });

    if (mySeq !== this.liveJoinSeq) {
      return emit({ status: 'disconnected' });
    }

    if (!tokenRes.ok) {
      const tokenErr = tokenRes as Extract<typeof tokenRes, { ok: false }>;
      if (params.canPublish) {
        const [preview, micPreview] = await Promise.all([
          this.startNativeCameraPreview(),
          this.startNativeMicCapture(),
        ]);
        if (mySeq !== this.liveJoinSeq) {
          this.stopNativeCameraPreview();
          this.stopNativeMicCapture();
          return emit({ status: 'disconnected' });
        }
        if (!preview.ok && preview.permissionDenied) {
          this.liveCameraOn = false;
        }
        if (!micPreview.ok && micPreview.permissionDenied) {
          this.liveMicEnabled = false;
        }
        return emit({
          status: tokenErr.unconfigured ? 'unconfigured' : 'error',
          localPreviewActive: preview.ok,
          cameraOn: this.liveCameraOn,
          micMuted: !this.liveMicEnabled,
          permissionDenied: preview.permissionDenied || micPreview.permissionDenied,
          errorMessage: preview.error || micPreview.error || tokenErr.error,
        });
      }
      return emit({
        status: tokenErr.unconfigured ? 'unconfigured' : 'error',
        errorMessage: tokenErr.error,
      });
    }

    try {
      const client = AgoraRTC.createClient({ mode: 'live', codec: 'vp8' });
      this.liveClient = client;

      await client.setClientRole(tokenRes.role === 'publisher' ? 'host' : 'audience');
      if (mySeq !== this.liveJoinSeq) {
        client.removeAllListeners();
        await client.leave().catch(() => {});
        return emit({ status: 'disconnected' });
      }

      client.on('network-quality', (stats) => {
        if (mySeq !== this.liveJoinSeq) return;
        emit({
          status: 'connected',
          networkQuality: Math.max(1, stats.downlinkNetworkQuality || 1),
        });
      });

      client.on('connection-state-change', (cur) => {
        if (mySeq !== this.liveJoinSeq) return;
        if (cur === 'RECONNECTING') emit({ status: 'reconnecting' });
        if (cur === 'CONNECTED') emit({ status: 'connected' });
        if (cur === 'DISCONNECTED') emit({ status: 'disconnected' });
      });

      client.on('token-privilege-will-expire', async () => {
        if (mySeq !== this.liveJoinSeq || this.liveClient !== client || !this.liveResourceId) return;
        const renewed = await requestAgoraRtcToken({
          channelName,
          channelType: 'live',
          resourceId: this.liveResourceId,
          requestedRole: this.canPublishLive ? 'publisher' : 'subscriber',
        });
        if (renewed.ok && mySeq === this.liveJoinSeq && this.liveClient === client) {
          await client.renewToken(renewed.token).catch(() => {});
        }
      });

      client.on('user-published', async (remoteUser, mediaType) => {
        if (mySeq !== this.liveJoinSeq || this.liveChannel !== channelName) return;
        if (mediaType === 'audio' || mediaType === 'video') {
          await this.subscribeLiveRemoteUser(client, remoteUser, channelName, mySeq, mediaType);
        }
      });

      client.on('user-unpublished', (remoteUser, mediaType) => {
        if (mySeq !== this.liveJoinSeq) return;
        const key = String(remoteUser.uid);
        if (!mediaType || mediaType === 'video') {
          this.liveRemoteVideoTracks.get(key)?.stop();
          this.liveRemoteVideoTracks.delete(key);
        }
        if (!mediaType || mediaType === 'audio') {
          this.liveRemoteAudioTracks.get(key)?.stop();
          this.liveRemoteAudioTracks.delete(key);
        }
        emit({ status: 'connected', remoteCount: this.liveRemoteVideoTracks.size });
      });

      client.on('user-left', (remoteUser) => {
        if (mySeq !== this.liveJoinSeq) return;
        const key = String(remoteUser.uid);
        this.liveRemoteVideoTracks.get(key)?.stop();
        this.liveRemoteVideoTracks.delete(key);
        this.liveRemoteAudioTracks.get(key)?.stop();
        this.liveRemoteAudioTracks.delete(key);
        emit({ status: 'connected', remoteCount: this.liveRemoteVideoTracks.size });
      });

      await client.join(tokenRes.appId, channelName, tokenRes.token, tokenRes.uid);
      if (mySeq !== this.liveJoinSeq) {
        client.removeAllListeners();
        await client.leave().catch(() => {});
        return emit({ status: 'disconnected' });
      }

      for (const remoteUser of client.remoteUsers) {
        if (remoteUser.hasVideo) {
          void this.subscribeLiveRemoteUser(client, remoteUser, channelName, mySeq, 'video');
        }
        if (remoteUser.hasAudio) {
          void this.subscribeLiveRemoteUser(client, remoteUser, channelName, mySeq, 'audio');
        }
      }

      let permissionDenied = false;
      let mediaError: string | undefined;

      if (tokenRes.role === 'publisher') {
        const pub = await this.publishLiveTracks(client, qualityMode, mySeq);
        permissionDenied = pub.permissionDenied;
        mediaError = pub.error;
      }

      return emit({
        status: 'connected',
        role: tokenRes.role,
        localPreviewActive: Boolean(this.localVideoTrack || this.localPreviewStream),
        cameraOn: this.liveCameraOn,
        permissionDenied,
        errorMessage: mediaError,
      });
    } catch (err) {
      const denied = isPermissionDeniedError(err);
      if (params.canPublish && !denied) {
        await this.startNativeCameraPreview();
      } else if (denied) {
        this.liveCameraOn = false;
      }
      return emit({
        status: 'error',
        localPreviewActive: Boolean(this.localPreviewStream),
        cameraOn: this.liveCameraOn,
        permissionDenied: denied,
        errorMessage: denied
          ? 'Camera/microphone permission denied. Allow access in browser settings and tap Retry Camera.'
          : err instanceof Error
          ? err.message
          : 'Unable to join Agora live stream',
      });
    }
  }

  private async publishLiveTracks(
    client: IAgoraRTCClient,
    qualityMode: 'HD' | 'Auto',
    expectedSeq: number
  ): Promise<{ permissionDenied: boolean; error?: string }> {
    let permissionDenied = false;
    let mediaError: string | undefined;

    try {
      const [audioTrack, videoTrack] = await AgoraRTC.createMicrophoneAndCameraTracks(
        { AEC: true, ANS: true, AGC: true },
        {
          encoderConfig: qualityMode === 'HD' ? '720p_1' : '480p_1',
          facingMode: this.facingMode,
        }
      );
      if (expectedSeq !== this.liveJoinSeq || this.liveClient !== client) {
        audioTrack.stop();
        audioTrack.close();
        videoTrack.stop();
        videoTrack.close();
        return { permissionDenied: false };
      }
      this.localAudioTrack = audioTrack;
      this.localVideoTrack = videoTrack;
      const devId = videoTrack.getMediaStreamTrack?.()?.getSettings?.()?.deviceId;
      if (devId) this.activeDeviceId = devId;

      await audioTrack.setEnabled(this.liveMicEnabled).catch(() => {});
      await videoTrack.setEnabled(this.liveCameraOn).catch(() => {});
      const localTarget = this.getLocalVideoTargetContainer();
      if (localTarget && this.liveCameraOn) {
        videoTrack.play(localTarget, { mirror: this.facingMode === 'user', fit: 'cover' });
      }
      await client.publish([audioTrack, videoTrack]);
      return { permissionDenied: false };
    } catch (err) {
      if (isPermissionDeniedError(err)) {
        permissionDenied = true;
      }
    }

    // Individual fallback when combined request failed (e.g., mic-only or cam-only permission)
    const tracksToPublish: Array<IMicrophoneAudioTrack | ICameraVideoTrack> = [];
    if (!this.localAudioTrack) {
      try {
        const audioTrack = await AgoraRTC.createMicrophoneAudioTrack({
          AEC: true,
          ANS: true,
          AGC: true,
        });
        if (expectedSeq === this.liveJoinSeq) {
          this.localAudioTrack = audioTrack;
          await audioTrack.setEnabled(this.liveMicEnabled).catch(() => {});
          tracksToPublish.push(audioTrack);
        } else {
          audioTrack.stop();
          audioTrack.close();
        }
      } catch (aErr) {
        if (isPermissionDeniedError(aErr)) {
          permissionDenied = true;
          this.liveMicEnabled = false;
        }
      }
    }

    if (!this.localVideoTrack) {
      try {
        const videoTrack = await AgoraRTC.createCameraVideoTrack({
          encoderConfig: qualityMode === 'HD' ? '720p_1' : '480p_1',
          facingMode: this.facingMode,
        });
        if (expectedSeq === this.liveJoinSeq) {
          this.localVideoTrack = videoTrack;
          const devId = videoTrack.getMediaStreamTrack?.()?.getSettings?.()?.deviceId;
          if (devId) this.activeDeviceId = devId;
          await videoTrack.setEnabled(this.liveCameraOn).catch(() => {});
          tracksToPublish.push(videoTrack);
          const localTarget = this.getLocalVideoTargetContainer();
          if (localTarget && this.liveCameraOn) {
            videoTrack.play(localTarget, { mirror: this.facingMode === 'user', fit: 'cover' });
          }
        } else {
          videoTrack.stop();
          videoTrack.close();
        }
      } catch (vErr) {
        if (isPermissionDeniedError(vErr)) {
          permissionDenied = true;
          this.liveCameraOn = false;
          mediaError =
            'Camera permission denied. Allow camera access in browser settings and tap Retry Camera.';
        } else {
          const preview = await this.startNativeCameraPreview();
          if (!preview.ok) {
            this.liveCameraOn = false;
            if (preview.permissionDenied) permissionDenied = true;
            mediaError = preview.error;
          }
        }
      }
    }

    if (tracksToPublish.length > 0 && expectedSeq === this.liveJoinSeq) {
      await client.publish(tracksToPublish).catch(() => {});
    }

    return { permissionDenied, error: mediaError };
  }

  public async setLiveSpeakerMuted(muted: boolean): Promise<void> {
    this.liveSpeakerMuted = muted;
    const targetVol = muted ? 0 : this.currentSpeakerVolume;
    this.liveRemoteAudioTracks.forEach((track) => {
      try {
        track.setVolume(targetVol);
        if (!muted) track.play();
      } catch {
        // ignore
      }
    });
    this.emitLiveSnapshot({ speakerMuted: muted });
  }

  public async setLiveMicEnabled(enabled: boolean): Promise<{
    ok: boolean;
    enabled: boolean;
    permissionDenied?: boolean;
    error?: string;
  }> {
    this.liveMicEnabled = enabled;
    if (this.localAudioTrack) {
      await this.localAudioTrack.setEnabled(enabled).catch(() => {});
      this.emitLiveSnapshot({ micMuted: !enabled });
      return { ok: true, enabled };
    }
    if (this.localNativeAudioStream) {
      this.localNativeAudioStream.getAudioTracks().forEach((t) => {
        t.enabled = enabled;
      });
      this.emitLiveSnapshot({ micMuted: !enabled });
      return { ok: true, enabled };
    }
    if (enabled && this.liveClient && this.canPublishLive) {
      try {
        this.localAudioTrack = await AgoraRTC.createMicrophoneAudioTrack({
          AEC: true,
          ANS: true,
          AGC: true,
        });
        await this.liveClient.publish([this.localAudioTrack]);
        this.emitLiveSnapshot({ micMuted: false });
        return { ok: true, enabled: true };
      } catch (err) {
        const denied = isPermissionDeniedError(err);
        this.liveMicEnabled = false;
        this.emitLiveSnapshot({ micMuted: true, permissionDenied: denied });
        return {
          ok: false,
          enabled: false,
          permissionDenied: denied,
          error: denied ? 'Microphone permission denied.' : 'Unable to start microphone.',
        };
      }
    }
    if (enabled && this.canPublishLive) {
      const nativeMic = await this.startNativeMicCapture();
      if (!nativeMic.ok) {
        this.liveMicEnabled = false;
      }
      this.emitLiveSnapshot({
        micMuted: !nativeMic.ok,
        permissionDenied: nativeMic.permissionDenied,
      });
      return {
        ok: nativeMic.ok,
        enabled: nativeMic.ok,
        permissionDenied: nativeMic.permissionDenied,
        error: nativeMic.error,
      };
    }
    this.emitLiveSnapshot({ micMuted: !enabled });
    return { ok: true, enabled };
  }

  public async setLiveCameraEnabled(enabled: boolean): Promise<{
    ok: boolean;
    cameraOn: boolean;
    previewActive: boolean;
    permissionDenied?: boolean;
    error?: string;
  }> {
    this.liveCameraOn = enabled;

    if (!enabled) {
      this.stopNativeCameraPreview();
      if (this.localVideoTrack) {
        try {
          await this.localVideoTrack.setEnabled(false);
        } catch {
          // If setEnabled(false) fails on stale track, tear it down cleanly so camera turns off
          const stale = this.localVideoTrack;
          this.localVideoTrack = null;
          if (this.liveClient) {
            await this.liveClient.unpublish([stale]).catch(() => {});
          }
          try {
            stale.stop();
            stale.close();
          } catch {
            // ignore
          }
        }
      }
      this.emitLiveSnapshot({ cameraOn: false, localPreviewActive: false });
      return { ok: true, cameraOn: false, previewActive: false };
    }

    // Turning camera ON: reuse healthy localVideoTrack first, otherwise fall through and create a fresh one
    if (this.localVideoTrack) {
      try {
        await this.localVideoTrack.setEnabled(true);
        const localTarget = this.getLocalVideoTargetContainer();
        if (localTarget) {
          this.localVideoTrack.play(localTarget, { mirror: this.facingMode === 'user', fit: 'cover' });
        }
        if (
          this.liveClient &&
          this.canPublishLive &&
          !this.liveClient.localTracks.includes(this.localVideoTrack)
        ) {
          await this.liveClient.publish([this.localVideoTrack]).catch(() => {});
        }
        this.emitLiveSnapshot({
          cameraOn: true,
          localPreviewActive: true,
          permissionDenied: false,
        });
        return { ok: true, cameraOn: true, previewActive: true };
      } catch (err) {
        // Stale or revoked track — release and re-acquire below
        const stale = this.localVideoTrack;
        this.localVideoTrack = null;
        if (this.liveClient) {
          await this.liveClient.unpublish([stale]).catch(() => {});
        }
        try {
          stale.stop();
          stale.close();
        } catch {
          // ignore
        }
        if (isPermissionDeniedError(err)) {
          this.liveCameraOn = false;
          this.emitLiveSnapshot({
            cameraOn: false,
            localPreviewActive: false,
            permissionDenied: true,
          });
          return {
            ok: false,
            cameraOn: false,
            previewActive: false,
            permissionDenied: true,
            error: 'Camera permission denied. Allow camera access in browser settings and tap Retry.',
          };
        }
      }
    }

    if (this.canPublishLive) {
      if (this.liveClient && this.liveChannel) {
        try {
          const track = await AgoraRTC.createCameraVideoTrack({
            encoderConfig: this.liveQualityMode === 'HD' ? '720p_1' : '480p_1',
            facingMode: this.facingMode,
          });
          this.localVideoTrack = track;
          const devId = track.getMediaStreamTrack?.()?.getSettings?.()?.deviceId;
          if (devId) this.activeDeviceId = devId;
          const localTarget = this.getLocalVideoTargetContainer();
          if (localTarget) {
            track.play(localTarget, { mirror: this.facingMode === 'user', fit: 'cover' });
          }
          await this.liveClient.publish([track]).catch(() => {});
          if (!this.localAudioTrack) {
            try {
              this.localAudioTrack = await AgoraRTC.createMicrophoneAudioTrack({
                AEC: true,
                ANS: true,
                AGC: true,
              });
              await this.localAudioTrack.setEnabled(this.liveMicEnabled).catch(() => {});
              await this.liveClient.publish([this.localAudioTrack]).catch(() => {});
            } catch {
              // ignore mic if unavailable
            }
          }
          this.emitLiveSnapshot({
            cameraOn: true,
            localPreviewActive: true,
            permissionDenied: false,
          });
          return { ok: true, cameraOn: true, previewActive: true };
        } catch (err) {
          if (isPermissionDeniedError(err)) {
            this.liveCameraOn = false;
            this.emitLiveSnapshot({
              cameraOn: false,
              localPreviewActive: false,
              permissionDenied: true,
            });
            return {
              ok: false,
              cameraOn: false,
              previewActive: false,
              permissionDenied: true,
              error: 'Camera permission denied. Allow camera access in browser settings and try again.',
            };
          }
        }
      }

      const res = await this.startNativeCameraPreview();
      if (!res.ok) {
        this.liveCameraOn = false;
      }
      this.emitLiveSnapshot({
        cameraOn: res.ok,
        localPreviewActive: res.ok,
        permissionDenied: res.permissionDenied,
      });
      return {
        ok: res.ok,
        cameraOn: res.ok,
        previewActive: res.ok,
        permissionDenied: res.permissionDenied,
        error: res.ok ? undefined : res.error,
      };
    }

    return { ok: true, cameraOn: enabled, previewActive: false };
  }

  public async flipLiveCamera(): Promise<{
    ok: boolean;
    facing: 'user' | 'environment';
    switchedHardware: boolean;
    message: string;
  }> {
    const nextFacing: 'user' | 'environment' =
      this.facingMode === 'user' ? 'environment' : 'user';
    this.facingMode = nextFacing;

    // Path 1: Agora ICameraVideoTrack active
    if (this.localVideoTrack) {
      try {
        const cameras = await AgoraRTC.getCameras();
        if (cameras.length > 1) {
          const currentId = this.getCurrentActiveVideoDeviceId();
          const rearRegex = /back|rear|environment|world|wide|ultra/i;
          const frontRegex = /front|user|face|selfie/i;
          const matcher = nextFacing === 'environment' ? rearRegex : frontRegex;
          const currentIdx = cameras.findIndex((c) => c.deviceId === currentId);
          const nextByCycle =
            currentIdx >= 0 ? cameras[(currentIdx + 1) % cameras.length] : undefined;
          const target =
            cameras.find((c) => c.deviceId && c.deviceId !== currentId && matcher.test(c.label || '')) ||
            (nextByCycle && nextByCycle.deviceId !== currentId ? nextByCycle : undefined) ||
            cameras.find((c) => c.deviceId && c.deviceId !== currentId);
          if (target) {
            try {
              await this.localVideoTrack.setDevice(target.deviceId);
              this.activeDeviceId = target.deviceId;
              const localTarget = this.getLocalVideoTargetContainer();
              if (this.liveCameraOn && localTarget) {
                this.localVideoTrack.play(localTarget, {
                  mirror: nextFacing === 'user',
                  fit: 'cover',
                });
              }
              this.emitLiveSnapshot({ facingMode: nextFacing });
              return {
                ok: true,
                facing: nextFacing,
                switchedHardware: true,
                message:
                  nextFacing === 'environment'
                    ? 'Switched to Rear camera'
                    : 'Switched to Front camera',
              };
            } catch {
              // Fall through to full track recreation below
            }
          }
        }

        // Track recreation with explicit facingMode (needed on mobile browsers exposing 1 logical device slot)
        const oldTrack = this.localVideoTrack;
        if (this.liveClient) {
          await this.liveClient.unpublish(oldTrack).catch(() => {});
        }
        oldTrack.stop();
        oldTrack.close();
        this.localVideoTrack = null;

        const newTrack = await AgoraRTC.createCameraVideoTrack({
          facingMode: nextFacing,
          encoderConfig: this.liveQualityMode === 'HD' ? '720p_1' : '480p_1',
        });
        this.localVideoTrack = newTrack;
        const devId = newTrack.getMediaStreamTrack?.()?.getSettings?.()?.deviceId;
        if (devId) this.activeDeviceId = devId;

        const localTarget = this.getLocalVideoTargetContainer();
        if (!this.liveCameraOn) {
          await newTrack.setEnabled(false);
        } else if (localTarget) {
          newTrack.play(localTarget, { mirror: nextFacing === 'user', fit: 'cover' });
        }
        if (this.liveClient) {
          await this.liveClient.publish(newTrack);
        }
        this.emitLiveSnapshot({ facingMode: nextFacing });
        return {
          ok: true,
          facing: nextFacing,
          switchedHardware: true,
          message:
            nextFacing === 'environment'
              ? 'Switched to Rear camera'
              : 'Switched to Front camera',
        };
      } catch (err) {
        if (isPermissionDeniedError(err)) {
          return {
            ok: false,
            facing: nextFacing,
            switchedHardware: false,
            message: 'Camera permission denied — allow access to switch cameras.',
          };
        }
      }
    }

    // Path 2: Native browser camera preview
    if (this.canPublishLive && this.liveCameraOn) {
      const preview = await this.startNativeCameraPreview(true);
      if (!preview.ok && preview.permissionDenied) {
        return {
          ok: false,
          facing: nextFacing,
          switchedHardware: false,
          message: preview.error || 'Camera permission denied.',
        };
      }
      this.emitLiveSnapshot({ facingMode: nextFacing });
      return {
        ok: true,
        facing: nextFacing,
        switchedHardware: Boolean(preview.switchedHardware),
        message:
          nextFacing === 'environment'
            ? preview.switchedHardware
              ? 'Switched to Rear camera'
              : 'Rear camera mode selected (1 camera on this device)'
            : preview.switchedHardware
            ? 'Switched to Front camera'
            : 'Front camera mode selected',
      };
    }

    this.emitLiveSnapshot({ facingMode: nextFacing });
    return {
      ok: true,
      facing: nextFacing,
      switchedHardware: false,
      message:
        nextFacing === 'environment'
          ? 'Rear camera selected'
          : 'Front camera selected',
    };
  }

  public async setLiveQuality(mode: 'HD' | 'Auto'): Promise<void> {
    this.liveQualityMode = mode;
    if (this.localVideoTrack) {
      await this.localVideoTrack
        .setEncoderConfiguration(mode === 'HD' ? '720p_1' : '480p_1')
        .catch(() => {});
    }
  }
}

export const agoraService = new VidMateAgoraController();
