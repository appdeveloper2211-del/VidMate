import type {
  CoHostGrants,
  ServerLiveStream,
  ServerLudoState,
  ServerRoom,
  ServerRoomMember,
  ServerRoomSeat,
  ServerUserProfile,
  SystemRole,
} from '../../server';
import { Capacitor } from '@capacitor/core';
import type {
  AccountStatus,
  AdminAuditEntry,
  AdminDashboardData,
  AdminNotificationBroadcast,
  AdminUserRecord,
  AdminWalletTransaction,
  AppThemeId,
  CpApplication,
  CpAuditEntry,
  CpCommissionRecord,
  CpDashboardData,
  CpProfile,
  DirectMessage,
  GameId,
  GameRoundResult,
  GenCAgencyRecord,
  GenCApplication,
  GenCAuditEntry,
  GenCDashboardData,
  GenCProfile,
  GiftItem,
  InboxThread,
  ProgramStatus,
  PublicAppSettings,
  ReportRecord,
  StoreCatalogItem,
  UserProgramRoles,
  VideoPost,
  WalletTransaction,
} from '../types';

export type {
  SystemRole,
  CoHostGrants,
  ServerLiveStream,
  ServerLudoState,
  ServerRoom,
  ServerRoomMember,
  ServerRoomSeat,
  ServerUserProfile,
};

const PRODUCTION_RAILWAY_BACKEND_URL = 'https://vidmate-production-6e43fded.up.railway.app';

function resolveBackendBase(): string {
  const configured = (import.meta.env.VITE_BACKEND_URL || '').trim().replace(/\/+$/, '');
  if (configured) return configured;

  if (typeof window !== 'undefined') {
    const hostname = (window.location?.hostname || '').toLowerCase();
    const isVercelVidmate = /^vidmate(?:-[a-z0-9-]+)?\.vercel\.app$/i.test(hostname);
    let isNative = false;
    try {
      isNative = Capacitor.isNativePlatform();
    } catch {
      isNative = false;
    }
    if (isVercelVidmate || isNative) {
      return PRODUCTION_RAILWAY_BACKEND_URL;
    }
  }
  return '';
}

const BACKEND_BASE = resolveBackendBase();

export function getResolvedBackendBase(): string {
  return BACKEND_BASE;
}

let activeBearerToken: string | null = null;
let firebaseIdToken: string | null = null;
let tokenProvider: ((forceRefresh?: boolean) => Promise<string | null>) | null = null;
let lastSessionParams: {
  userId?: string;
  username?: string;
  avatar?: string;
  role: SystemRole;
  coHostGrants?: Partial<CoHostGrants>;
  guestApproved?: boolean;
  sandboxTestId?: string;
} | null = null;
let pendingSessionRecovery: Promise<string | null> | null = null;

export function apiUrl(path: string): string {
  return `${BACKEND_BASE}${path}`;
}

export function setFirebaseIdToken(token: string | null) {
  firebaseIdToken = token;
}

export function registerFirebaseTokenProvider(
  provider: ((forceRefresh?: boolean) => Promise<string | null>) | null
) {
  tokenProvider = provider;
}

export function getAuthHeader(): string | null {
  if (activeBearerToken) return `Bearer ${activeBearerToken}`;
  if (firebaseIdToken) return `Bearer ${firebaseIdToken}`;
  return null;
}

export function getRawAuthToken(): string | null {
  return activeBearerToken || firebaseIdToken || null;
}

async function ensureAuthHeader(): Promise<string | null> {
  if (activeBearerToken) return `Bearer ${activeBearerToken}`;
  if (firebaseIdToken) return `Bearer ${firebaseIdToken}`;
  if (tokenProvider) {
    const fresh = await tokenProvider(false).catch(() => null);
    if (fresh) {
      firebaseIdToken = fresh;
      return `Bearer ${fresh}`;
    }
  }
  return null;
}

async function recoverAuthHeader(): Promise<string | null> {
  if (pendingSessionRecovery) return pendingSessionRecovery;
  pendingSessionRecovery = (async () => {
    activeBearerToken = null;
    if (tokenProvider && !lastSessionParams?.sandboxTestId) {
      const fresh = await tokenProvider(true).catch(() => null);
      if (fresh) {
        firebaseIdToken = fresh;
      }
    }
    if (lastSessionParams) {
      try {
        const res = await fetch(apiUrl('/api/auth/session'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...lastSessionParams,
            firebaseIdToken: lastSessionParams.sandboxTestId
              ? undefined
              : firebaseIdToken || undefined,
          }),
        });
        const contentType = res.headers.get('content-type') || '';
        if (res.ok && contentType.includes('application/json')) {
          const data = await res.json();
          if (data?.token) {
            activeBearerToken = data.token;
            return `Bearer ${activeBearerToken}`;
          }
        }
      } catch {
        // fall through to Firebase ID token if available
      }
    }
    if (firebaseIdToken) {
      return `Bearer ${firebaseIdToken}`;
    }
    return null;
  })();

  try {
    return await pendingSessionRecovery;
  } finally {
    pendingSessionRecovery = null;
  }
}

async function authFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const authHeader = await ensureAuthHeader();
  const buildHeaders = (headerVal: string | null) => {
    const headers = new Headers(init.headers || {});
    if (headerVal) {
      headers.set('Authorization', headerVal);
    }
    return headers;
  };

  let res = await fetch(apiUrl(path), {
    ...init,
    headers: buildHeaders(authHeader),
  });

  if (res.status === 401) {
    const recovered = await recoverAuthHeader();
    if (recovered) {
      res = await fetch(apiUrl(path), {
        ...init,
        headers: buildHeaders(recovered),
      });
    }
  }

  return res;
}

async function safeParseJson<T = Record<string, unknown>>(res: Response): Promise<T | null> {
  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    return null;
  }
  return res.json().catch(() => null);
}

export interface RealtimeEventHandlers {
  onStreamsUpdated?: (data: Record<string, unknown>) => void;
  onStreamUpdated?: (data: Record<string, unknown>) => void;
  onRoomsUpdated?: (data: Record<string, unknown>) => void;
  onRoomUpdated?: (data: Record<string, unknown>) => void;
  onThemeUpdated?: (data: Record<string, unknown>) => void;
  onAppSettingsUpdated?: (data: Record<string, unknown>) => void;
  onCatalogUpdated?: (data: Record<string, unknown>) => void;
  onNotificationsUpdated?: (data: Record<string, unknown>) => void;
  onWalletUpdated?: (data: Record<string, unknown>) => void;
  onProfileUpdated?: (data: Record<string, unknown>) => void;
}

export function subscribeRealtimeEvents(handlers: RealtimeEventHandlers): () => void {
  if (typeof window === 'undefined' || typeof EventSource === 'undefined') {
    return () => {};
  }
  let es: EventSource | null = null;
  try {
    es = new EventSource(apiUrl('/api/events'));
  } catch {
    return () => {};
  }

  const parseData = (ev: Event): Record<string, unknown> => {
    try {
      const msg = ev as MessageEvent<string>;
      return msg.data ? JSON.parse(msg.data) : {};
    } catch {
      return {};
    }
  };

  const onStreams = (ev: Event) => handlers.onStreamsUpdated?.(parseData(ev));
  const onStream = (ev: Event) => handlers.onStreamUpdated?.(parseData(ev));
  const onRooms = (ev: Event) => handlers.onRoomsUpdated?.(parseData(ev));
  const onRoom = (ev: Event) => handlers.onRoomUpdated?.(parseData(ev));
  const onTheme = (ev: Event) => handlers.onThemeUpdated?.(parseData(ev));
  const onSettings = (ev: Event) => handlers.onAppSettingsUpdated?.(parseData(ev));
  const onCatalog = (ev: Event) => handlers.onCatalogUpdated?.(parseData(ev));
  const onNotifications = (ev: Event) => handlers.onNotificationsUpdated?.(parseData(ev));
  const onWallet = (ev: Event) => handlers.onWalletUpdated?.(parseData(ev));
  const onProfile = (ev: Event) => handlers.onProfileUpdated?.(parseData(ev));

  es.addEventListener('streams_updated', onStreams);
  es.addEventListener('stream_updated', onStream);
  es.addEventListener('rooms_updated', onRooms);
  es.addEventListener('room_updated', onRoom);
  es.addEventListener('theme_updated', onTheme);
  es.addEventListener('app_settings_updated', onSettings);
  es.addEventListener('catalog_updated', onCatalog);
  es.addEventListener('notifications_updated', onNotifications);
  es.addEventListener('wallet_updated', onWallet);
  es.addEventListener('profile_updated', onProfile);

  return () => {
    if (!es) return;
    es.removeEventListener('streams_updated', onStreams);
    es.removeEventListener('stream_updated', onStream);
    es.removeEventListener('rooms_updated', onRooms);
    es.removeEventListener('room_updated', onRoom);
    es.removeEventListener('theme_updated', onTheme);
    es.removeEventListener('app_settings_updated', onSettings);
    es.removeEventListener('catalog_updated', onCatalog);
    es.removeEventListener('notifications_updated', onNotifications);
    es.removeEventListener('wallet_updated', onWallet);
    es.removeEventListener('profile_updated', onProfile);
    es.close();
  };
}

export async function fetchBackendHealth(): Promise<{
  ok: boolean;
  agoraConfigured: boolean;
  firebaseAdminReady: boolean;
} | null> {
  try {
    const res = await fetch(apiUrl('/api/health'));
    if (!res.ok) return null;
    const data = await safeParseJson<{
      ok: boolean;
      agoraConfigured: boolean;
      firebaseAdminReady: boolean;
    }>(res);
    return data && data.ok ? data : null;
  } catch {
    return null;
  }
}

export function clearBackendSessionToken() {
  activeBearerToken = null;
  firebaseIdToken = null;
  lastSessionParams = null;
}

export async function createBackendSession(params: {
  userId?: string;
  username?: string;
  avatar?: string;
  role: SystemRole;
  coHostGrants?: Partial<CoHostGrants>;
  guestApproved?: boolean;
  sandboxTestId?: string;
}) {
  if (!params.sandboxTestId && !firebaseIdToken && tokenProvider) {
    const fresh = await tokenProvider(false).catch(() => null);
    if (fresh) firebaseIdToken = fresh;
  }
  const res = await fetch(apiUrl('/api/auth/session'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      ...params,
      firebaseIdToken: params.sandboxTestId ? undefined : firebaseIdToken || undefined,
    }),
  });
  const data = await safeParseJson<Record<string, unknown>>(res);
  if (!res.ok || !data || typeof data.token !== 'string') {
    const contentType = res.headers.get('content-type') || '';
    const isNonJson = !contentType.includes('application/json');
    const serverError =
      data && typeof data.error === 'string' && data.error.trim()
        ? data.error.trim()
        : isNonJson
        ? `Backend API returned non-JSON response (${res.status}) from ${BACKEND_BASE || 'same-origin'}. Verify VITE_BACKEND_URL and Railway deployment.`
        : `Failed to create role session (${res.status})`;
    throw new Error(serverError);
  }
  activeBearerToken = data.token;
  lastSessionParams = { ...params };
  return data as unknown as {
    token: string;
    userId: string;
    username: string;
    role: SystemRole;
    coHostGrants: CoHostGrants;
    guestApproved: boolean;
    coins?: number;
    isTestAccount?: boolean;
    isAdmin?: boolean;
    isTestSandbox?: boolean;
    profile?: ServerUserProfile;
  };
}

export async function fetchDevSandboxApi(): Promise<{
  accounts: Array<{ profile: ServerUserProfile; coins: number }>;
}> {
  try {
    const res = await fetch(apiUrl('/api/dev/sandbox'));
    if (!res.ok) return { accounts: [] };
    const data = await safeParseJson<{ accounts?: Array<{ profile: ServerUserProfile; coins: number }> }>(res);
    return { accounts: Array.isArray(data?.accounts) ? data.accounts : [] };
  } catch {
    return { accounts: [] };
  }
}

export async function seedDevSandboxApi(): Promise<{
  ok: boolean;
  room?: ServerRoom;
  stream?: ServerLiveStream;
} | null> {
  try {
    const res = await fetch(apiUrl('/api/dev/sandbox/seed'), { method: 'POST' });
    if (!res.ok) return null;
    return await safeParseJson(res);
  } catch {
    return null;
  }
}

export async function requestAgoraRtcToken(params: {
  channelName: string;
  channelType: 'live' | 'room';
  resourceId?: string;
  requestedRole?: 'publisher' | 'subscriber';
}): Promise<
  | {
      ok: true;
      token: string;
      appId: string;
      uid: number;
      channelName: string;
      role: 'publisher' | 'subscriber';
      expiresAt: number;
    }
  | {
      ok: false;
      status: number;
      error: string;
      unconfigured?: boolean;
    }
> {
  const res = await authFetch('/api/agora/token', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(params),
  });

  const data = (await safeParseJson<Record<string, unknown>>(res)) || {};
  if (!res.ok || typeof data.token !== 'string') {
    return {
      ok: false,
      status: res.status,
      error:
        typeof data.error === 'string'
          ? data.error
          : `Failed to obtain RTC token (${res.status})`,
      unconfigured: res.status === 503,
    };
  }
  return {
    ok: true,
    ...(data as {
      token: string;
      appId: string;
      uid: number;
      channelName: string;
      role: 'publisher' | 'subscriber';
      expiresAt: number;
    }),
  };
}

// ==========================================
// VIDEO LIVE API
// ==========================================
export async function fetchActiveLiveStreamsMeta(): Promise<{
  streams: ServerLiveStream[];
  endedIds: string[];
}> {
  try {
    const res = await fetch(apiUrl('/api/live/streams'));
    if (!res.ok) return { streams: [], endedIds: [] };
    const data = await safeParseJson<{
      streams?: ServerLiveStream[];
      endedIds?: string[];
    }>(res);
    return {
      streams: Array.isArray(data?.streams) ? data.streams : [],
      endedIds: Array.isArray(data?.endedIds) ? data.endedIds : [],
    };
  } catch {
    return { streams: [], endedIds: [] };
  }
}

export async function fetchActiveLiveStreams(): Promise<ServerLiveStream[]> {
  const { streams } = await fetchActiveLiveStreamsMeta();
  return streams;
}

export async function createOwnLiveStreamWithStatus(
  title: string,
  coverTheme = 'Crimson Studio',
  category: 'Following' | 'Popular' = 'Popular'
): Promise<{ ok: boolean; status: number; error?: string; stream?: ServerLiveStream }> {
  const authHeader = await ensureAuthHeader();
  if (!authHeader) {
    return { ok: false, status: 401, error: 'Session expired. Please sign in and try again.' };
  }
  const res = await authFetch('/api/live/streams', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ title, coverTheme, category }),
  });
  const data = await safeParseJson<{ stream?: ServerLiveStream; error?: string }>(res);
  if (!res.ok || !data?.stream) {
    const contentType = res.headers.get('content-type') || '';
    const isNonJson = !contentType.includes('application/json');
    const fallbackError = isNonJson
      ? `Server returned non-JSON response (${res.status}) from ${BACKEND_BASE || 'same-origin'}. Check Railway backend health.`
      : `Unable to start live room on server (${res.status}).`;
    return {
      ok: false,
      status: res.status,
      error: data?.error || fallbackError,
    };
  }
  return { ok: true, status: res.status, stream: data.stream };
}

export async function createOwnLiveStream(
  title: string,
  coverTheme = 'Crimson Studio',
  category: 'Following' | 'Popular' = 'Popular'
): Promise<ServerLiveStream | null> {
  const res = await createOwnLiveStreamWithStatus(title, coverTheme, category);
  return res.stream || null;
}

export async function fetchLiveStreamDetailApi(streamId: string): Promise<ServerLiveStream | null> {
  try {
    const res = await fetch(apiUrl(`/api/live/streams/${encodeURIComponent(streamId)}`));
    if (!res.ok) return null;
    const data = await safeParseJson<{ stream?: ServerLiveStream }>(res);
    return data?.stream || null;
  } catch {
    return null;
  }
}

export interface LiveStreamHydratePayload {
  hostId: string;
  hostName: string;
  hostAvatar?: string;
  channelName?: string;
  title: string;
  category?: 'Following' | 'Popular';
}

export async function joinLiveStreamApi(
  streamId: string,
  hydrate?: LiveStreamHydratePayload
): Promise<ServerLiveStream | null> {
  const res = await joinLiveStreamWithStatusApi(streamId, hydrate);
  return res.stream || null;
}

export async function joinLiveStreamWithStatusApi(
  streamId: string,
  hydrate?: LiveStreamHydratePayload
): Promise<{ ok: boolean; status: number; error?: string; stream?: ServerLiveStream }> {
  const authHeader = await ensureAuthHeader();
  if (!authHeader) return { ok: false, status: 401, error: 'Unauthorized' };
  const res = await authFetch(`/api/live/streams/${encodeURIComponent(streamId)}/join`, {
    method: 'POST',
    headers: hydrate ? { 'Content-Type': 'application/json' } : undefined,
    body: hydrate ? JSON.stringify({ hydrate }) : undefined,
  });
  const data = (await safeParseJson<{ error?: string; stream?: ServerLiveStream }>(res)) || {};
  return {
    ok: res.ok && Boolean(data.stream),
    status: res.status,
    error: data?.error,
    stream: data?.stream,
  };
}

export async function heartbeatLiveStreamApi(streamId: string): Promise<boolean> {
  const authHeader = await ensureAuthHeader();
  if (!authHeader) return false;
  try {
    const res = await authFetch(`/api/live/streams/${encodeURIComponent(streamId)}/heartbeat`, {
      method: 'POST',
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function leaveLiveStreamApi(streamId: string): Promise<boolean> {
  const authHeader = await ensureAuthHeader();
  if (!authHeader) return false;
  const res = await authFetch(`/api/live/streams/${encodeURIComponent(streamId)}/leave`, {
    method: 'POST',
  });
  return res.ok;
}

export function sendBeaconLeaveLive(streamId: string): void {
  const token = getRawAuthToken();
  if (!token || typeof fetch === 'undefined') return;
  try {
    void fetch(apiUrl(`/api/live/streams/${encodeURIComponent(streamId)}/leave`), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ token }),
      keepalive: true,
    }).catch(() => {});
  } catch {
    // ignore unload errors
  }
}

export function sendBeaconEndLive(streamId: string): void {
  const token = getRawAuthToken();
  if (!token || typeof fetch === 'undefined') return;
  try {
    void fetch(apiUrl(`/api/live/streams/${encodeURIComponent(streamId)}/end`), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ hostEnd: true }),
      keepalive: true,
    }).catch(() => {});
  } catch {
    // ignore unload errors
  }
}

export async function endLiveStreamApi(
  streamId: string
): Promise<{ ok: boolean; status?: number; error?: string }> {
  const authHeader = await ensureAuthHeader();
  if (!authHeader) return { ok: false, status: 401, error: 'Unauthorized' };
  const res = await authFetch(`/api/live/streams/${encodeURIComponent(streamId)}/end`, {
    method: 'POST',
  });
  const data = (await safeParseJson<{ error?: string }>(res)) || {};
  return { ok: res.ok, status: res.status, error: data.error };
}

export async function dispatchLiveAction(
  streamId: string,
  action: string,
  payload: Record<string, unknown> = {}
): Promise<{ ok: boolean; status: number; error?: string; stream?: ServerLiveStream }> {
  const res = await authFetch(`/api/live/streams/${encodeURIComponent(streamId)}/action`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ action, ...payload }),
  });

  const data = (await safeParseJson<{ error?: string; stream?: ServerLiveStream }>(res)) || {};
  return {
    ok: res.ok,
    status: res.status,
    error: data.error,
    stream: data.stream,
  };
}

// ==========================================
// PARTY ROOMS API
// ==========================================
export async function fetchActiveRoomsMeta(): Promise<{
  rooms: ServerRoom[];
  closedIds: string[];
}> {
  try {
    const res = await fetch(apiUrl('/api/rooms'));
    if (!res.ok) return { rooms: [], closedIds: [] };
    const data = await safeParseJson<{
      rooms?: ServerRoom[];
      closedIds?: string[];
    }>(res);
    return {
      rooms: Array.isArray(data?.rooms) ? data.rooms : [],
      closedIds: Array.isArray(data?.closedIds) ? data.closedIds : [],
    };
  } catch {
    return { rooms: [], closedIds: [] };
  }
}

export async function fetchActiveRoomsApi(): Promise<ServerRoom[]> {
  const { rooms } = await fetchActiveRoomsMeta();
  return rooms;
}

export async function fetchRoomDetailApi(roomId: string): Promise<ServerRoom | null> {
  const authHeader = await ensureAuthHeader();
  if (!authHeader) return null;
  const res = await authFetch(`/api/rooms/${encodeURIComponent(roomId)}`);
  if (!res.ok) return null;
  const data = await safeParseJson<{ room?: ServerRoom }>(res);
  return data?.room || null;
}

export async function createServerRoomWithStatus(params: {
  title: string;
  roomType: string;
  category?: string;
  privacy: 'Public' | 'Private' | 'Friends Only';
  topic?: string;
  announcement?: string;
  backgroundTheme?: 'Royal' | 'Luxury' | 'Neon' | 'Nature' | 'Galaxy';
  backgroundUrl?: string;
}): Promise<{ ok: boolean; status: number; error?: string; room?: ServerRoom }> {
  const authHeader = await ensureAuthHeader();
  if (!authHeader) {
    return { ok: false, status: 401, error: 'Session expired. Please sign in and try again.' };
  }
  const res = await authFetch('/api/rooms', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(params),
  });
  const data = await safeParseJson<{ room?: ServerRoom; error?: string }>(res);
  if (!res.ok || !data?.room) {
    return {
      ok: false,
      status: res.status,
      error: data?.error || `Unable to create room on server (${res.status}).`,
    };
  }
  return { ok: true, status: res.status, room: data.room };
}

export async function createServerRoom(params: {
  title: string;
  roomType: string;
  category?: string;
  privacy: 'Public' | 'Private' | 'Friends Only';
  topic?: string;
  announcement?: string;
  backgroundTheme?: 'Royal' | 'Luxury' | 'Neon' | 'Nature' | 'Galaxy';
  backgroundUrl?: string;
}): Promise<ServerRoom | null> {
  const res = await createServerRoomWithStatus(params);
  return res.room || null;
}

export interface RoomHydratePayload {
  roomCode: string;
  channelName?: string;
  title: string;
  category?: string;
  privacy?: 'Public' | 'Private' | 'Friends Only';
  hostId: string;
  hostName: string;
  hostAvatar?: string;
  backgroundTheme?: 'Royal' | 'Luxury' | 'Neon' | 'Nature' | 'Galaxy';
  backgroundUrl?: string;
}

export async function joinRoomApi(
  roomId: string,
  hydrate?: RoomHydratePayload
): Promise<ServerRoom | null> {
  const authHeader = await ensureAuthHeader();
  if (!authHeader) return null;
  const res = await authFetch(`/api/rooms/${encodeURIComponent(roomId)}/join`, {
    method: 'POST',
    headers: hydrate ? { 'Content-Type': 'application/json' } : undefined,
    body: hydrate ? JSON.stringify({ hydrate }) : undefined,
  });
  if (!res.ok) return null;
  const data = await safeParseJson<{ room?: ServerRoom }>(res);
  return data?.room || null;
}

export async function heartbeatRoomApi(roomId: string): Promise<boolean> {
  const authHeader = await ensureAuthHeader();
  if (!authHeader) return false;
  try {
    const res = await authFetch(`/api/rooms/${encodeURIComponent(roomId)}/heartbeat`, {
      method: 'POST',
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function leaveRoomApi(roomId: string): Promise<boolean> {
  const authHeader = await ensureAuthHeader();
  if (!authHeader) return false;
  const res = await authFetch(`/api/rooms/${encodeURIComponent(roomId)}/leave`, {
    method: 'POST',
  });
  return res.ok;
}

export function sendBeaconLeaveRoom(roomId: string): void {
  const token = getRawAuthToken();
  if (!token || typeof fetch === 'undefined') return;
  try {
    void fetch(apiUrl(`/api/rooms/${encodeURIComponent(roomId)}/leave`), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ token }),
      keepalive: true,
    }).catch(() => {});
  } catch {
    // ignore unload errors
  }
}

export function sendBeaconEndRoom(roomId: string): void {
  const token = getRawAuthToken();
  if (!token || typeof fetch === 'undefined') return;
  try {
    void fetch(apiUrl(`/api/rooms/${encodeURIComponent(roomId)}/end`), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ hostEnd: true }),
      keepalive: true,
    }).catch(() => {});
  } catch {
    // ignore unload errors
  }
}

export async function endRoomApi(
  roomId: string
): Promise<{ ok: boolean; status?: number; error?: string }> {
  const authHeader = await ensureAuthHeader();
  if (!authHeader) return { ok: false, status: 401, error: 'Unauthorized' };
  const res = await authFetch(`/api/rooms/${encodeURIComponent(roomId)}/end`, {
    method: 'POST',
  });
  const data = (await safeParseJson<{ error?: string }>(res)) || {};
  return { ok: res.ok, status: res.status, error: data.error };
}

export async function dispatchRoomControl(
  roomId: string,
  action: string,
  payload: Record<string, unknown> = {}
): Promise<{ ok: boolean; status: number; error?: string; room?: ServerRoom }> {
  const res = await authFetch(`/api/rooms/${encodeURIComponent(roomId)}/control`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ action, ...payload }),
  });

  const data = (await safeParseJson<{ error?: string; room?: ServerRoom }>(res)) || {};
  return { ok: res.ok, status: res.status, error: data.error, room: data.room };
}

// ==========================================
// PROFILE, USERS & FOLLOW API
// ==========================================
export async function searchRegisteredUsersApi(queryStr = ''): Promise<ServerUserProfile[]> {
  const authHeader = await ensureAuthHeader();
  if (!authHeader) return [];
  const res = await fetch(apiUrl(`/api/users?q=${encodeURIComponent(queryStr)}`), {
    headers: { Authorization: authHeader },
  });
  if (!res.ok) return [];
  const data = await res.json().catch(() => ({}));
  return Array.isArray(data.users) ? data.users : [];
}

export async function fetchOwnProfileApi(): Promise<ServerUserProfile | null> {
  const authHeader = await ensureAuthHeader();
  if (!authHeader) return null;
  const res = await fetch(apiUrl('/api/profile'), {
    headers: { Authorization: authHeader },
  });
  if (!res.ok) return null;
  const data = await res.json().catch(() => null);
  return data?.profile || null;
}

export async function uploadProfileMediaApi(
  kind: 'avatar' | 'cover',
  file: File
): Promise<string | null> {
  const authHeader = await ensureAuthHeader();
  if (!authHeader) return null;
  const imageBase64 = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.readAsDataURL(file);
  });
  const res = await fetch(apiUrl('/api/profile/media'), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: authHeader,
    },
    body: JSON.stringify({
      kind,
      imageBase64,
      mimeType: file.type || 'image/jpeg',
    }),
  });
  if (!res.ok) return null;
  const data = await res.json().catch(() => null);
  return data?.url ? apiUrl(String(data.url)) : null;
}

export async function fetchUserProfileApi(
  targetId: string
): Promise<{ profile: ServerUserProfile; isFollowing: boolean } | null> {
  const authHeader = await ensureAuthHeader();
  if (!authHeader) return null;
  const res = await fetch(apiUrl(`/api/profile/${encodeURIComponent(targetId)}`), {
    headers: { Authorization: authHeader },
  });
  if (!res.ok) return null;
  return res.json();
}

export async function updateProfileApi(
  targetUserId: string,
  updates: Partial<{
    name: string;
    handle: string;
    bio: string;
    avatar: string;
    coverId: string;
    customCoverUrl: string;
    city: string;
    countryCode: string;
    gender: string;
    birthday: string;
  }>
): Promise<{ ok: boolean; status: number; error?: string; profile?: ServerUserProfile; nextAllowedAt?: number }> {
  const authHeader = await ensureAuthHeader();
  if (!authHeader) return { ok: false, status: 401, error: 'Unauthorized' };
  const res = await fetch(apiUrl(`/api/profile/${encodeURIComponent(targetUserId)}`), {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: authHeader,
    },
    body: JSON.stringify(updates),
  });
  const data = await res.json().catch(() => ({}));
  return {
    ok: res.ok,
    status: res.status,
    error: data.error,
    profile: data.profile,
    nextAllowedAt: data.nextAllowedAt,
  };
}

export async function toggleFollowApi(
  targetId: string,
  follow: boolean,
  targetName?: string
): Promise<{
  ok: boolean;
  error?: string;
  following?: boolean;
  myFollowingCount?: number;
  targetFollowersCount?: number;
}> {
  const authHeader = await ensureAuthHeader();
  if (!authHeader) return { ok: false, error: 'Unauthorized' };
  const res = await fetch(apiUrl(`/api/follow/${encodeURIComponent(targetId)}`), {
    method: follow ? 'POST' : 'DELETE',
    headers: {
      'Content-Type': 'application/json',
      Authorization: authHeader,
    },
    body: follow ? JSON.stringify({ targetName }) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, ...data };
}

// ==========================================
// INBOX, EDIT/DELETE/REPLY & VOICE API
// ==========================================
export async function fetchInboxThreadsApi(): Promise<InboxThread[]> {
  const authHeader = await ensureAuthHeader();
  if (!authHeader) return [];
  const res = await fetch(apiUrl('/api/inbox'), {
    headers: { Authorization: authHeader },
  });
  if (!res.ok) return [];
  const data = await res.json().catch(() => ({}));
  return Array.isArray(data.threads) ? data.threads : [];
}

export async function startDmThreadApi(
  targetUserId: string,
  targetName?: string,
  targetAvatar?: string
): Promise<InboxThread | null> {
  const authHeader = await ensureAuthHeader();
  if (!authHeader) return null;
  const res = await fetch(apiUrl('/api/inbox/threads'), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: authHeader,
    },
    body: JSON.stringify({ targetUserId, targetName, targetAvatar }),
  });
  if (!res.ok) return null;
  const data = await res.json().catch(() => null);
  return data?.thread || null;
}

export async function uploadVoiceRecordingApi(
  audioBase64: string,
  mimeType: string,
  durationSec: number
): Promise<{ mediaUrl: string; durationSec: number } | null> {
  const authHeader = await ensureAuthHeader();
  if (!authHeader) return null;
  const res = await fetch(apiUrl('/api/inbox/voice'), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: authHeader,
    },
    body: JSON.stringify({ audioBase64, mimeType, durationSec }),
  });
  if (!res.ok) return null;
  const data = await res.json().catch(() => null);
  return data ? { mediaUrl: apiUrl(data.mediaUrl), durationSec: data.durationSec } : null;
}

export async function sendInboxMessageApi(
  threadId: string,
  payload: {
    text: string;
    kind?: DirectMessage['kind'];
    mediaUrl?: string;
    durationSec?: number;
    giftName?: string;
    replyToId?: string;
    replyToText?: string;
    replyToSender?: string;
  }
): Promise<DirectMessage | null> {
  const authHeader = await ensureAuthHeader();
  if (!authHeader) return null;
  const res = await fetch(apiUrl(`/api/inbox/${encodeURIComponent(threadId)}/messages`), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: authHeader,
    },
    body: JSON.stringify(payload),
  });
  if (!res.ok) return null;
  const data = await res.json().catch(() => null);
  return data?.message || null;
}

export async function editInboxMessageApi(
  threadId: string,
  msgId: string,
  text: string
): Promise<{ ok: boolean; error?: string; message?: DirectMessage }> {
  const authHeader = await ensureAuthHeader();
  if (!authHeader) return { ok: false, error: 'Unauthorized' };
  const res = await fetch(
    apiUrl(`/api/inbox/${encodeURIComponent(threadId)}/messages/${encodeURIComponent(msgId)}`),
    {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: authHeader,
      },
      body: JSON.stringify({ text }),
    }
  );
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, error: data.error, message: data.message };
}

export async function deleteInboxMessageApi(
  threadId: string,
  msgId: string
): Promise<{ ok: boolean; error?: string; message?: DirectMessage }> {
  const authHeader = await ensureAuthHeader();
  if (!authHeader) return { ok: false, error: 'Unauthorized' };
  const res = await fetch(
    apiUrl(`/api/inbox/${encodeURIComponent(threadId)}/messages/${encodeURIComponent(msgId)}`),
    {
      method: 'DELETE',
      headers: { Authorization: authHeader },
    }
  );
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, error: data.error, message: data.message };
}

// ==========================================
// VIDEOS API
// ==========================================
export async function fetchServerVideosApi(): Promise<VideoPost[]> {
  try {
    const res = await fetch(apiUrl('/api/videos'));
    if (!res.ok) return [];
    const data = await res.json();
    if (!Array.isArray(data.videos)) return [];
    return data.videos.map((v: Record<string, unknown>) => ({
      id: String(v.id),
      authorId: String(v.authorId || ''),
      handle: String(v.handle || '@user'),
      displayName: String(v.displayName || 'Creator'),
      verified: false,
      avatar: String(v.avatar || ''),
      poster: String(v.poster || ''),
      videoUrl: v.videoUrl ? String(v.videoUrl) : undefined,
      caption: String(v.caption || ''),
      hashtags: String(v.hashtags || ''),
      likes: Number(v.likes || 0),
      likesDisplay: String(v.likes || 0),
      commentsDisplay: '0',
      sharesDisplay: '0',
      viewsDisplay: '1',
      category: (v.category as VideoPost['category']) || 'For You',
      soundName: String(v.soundName || 'Original Sound'),
    }));
  } catch {
    return [];
  }
}

export async function publishVideoApi(post: {
  caption: string;
  hashtags: string;
  category: 'Following' | 'For You' | 'Trending';
  poster: string;
  videoUrl?: string;
  soundName?: string;
}): Promise<VideoPost | null> {
  const authHeader = await ensureAuthHeader();
  if (!authHeader) return null;
  const res = await fetch(apiUrl('/api/videos'), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: authHeader,
    },
    body: JSON.stringify(post),
  });
  if (!res.ok) return null;
  const data = await res.json().catch(() => null);
  const v = data?.video;
  if (!v) return null;
  return {
    id: String(v.id),
    authorId: String(v.authorId || ''),
    handle: String(v.handle || '@user'),
    displayName: String(v.displayName || 'Creator'),
    verified: false,
    avatar: String(v.avatar || ''),
    poster: String(v.poster || ''),
    videoUrl: v.videoUrl ? String(v.videoUrl) : undefined,
    caption: String(v.caption || ''),
    hashtags: String(v.hashtags || ''),
    likes: 0,
    likesDisplay: '0',
    commentsDisplay: '0',
    sharesDisplay: '0',
    viewsDisplay: '1',
    category: v.category || 'For You',
    soundName: String(v.soundName || 'Original Sound'),
  };
}

// ==========================================
// WALLET & COIN GAMES API
// ==========================================
export async function fetchWalletApi(): Promise<{
  coins: number;
  transactions: WalletTransaction[];
  isTestAccount: boolean;
} | null> {
  const authHeader = await ensureAuthHeader();
  if (!authHeader) return null;
  const res = await fetch(apiUrl('/api/wallet'), {
    headers: { Authorization: authHeader },
  });
  if (!res.ok) return null;
  return res.json().catch(() => null);
}

export async function topupWalletApi(
  coins: number,
  title?: string,
  type: 'topup' | 'earn' = 'topup'
): Promise<{ coins: number; transactions: WalletTransaction[] } | null> {
  const authHeader = await ensureAuthHeader();
  if (!authHeader) return null;
  const res = await fetch(apiUrl('/api/wallet/topup'), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: authHeader,
    },
    body: JSON.stringify({ coins, title, type }),
  });
  if (!res.ok) return null;
  return res.json().catch(() => null);
}

export async function spendWalletApi(
  amount: number,
  title: string
): Promise<{ ok: boolean; coins?: number; error?: string }> {
  const authHeader = await ensureAuthHeader();
  if (!authHeader) return { ok: false, error: 'Unauthorized' };
  const res = await fetch(apiUrl('/api/wallet/spend'), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: authHeader,
    },
    body: JSON.stringify({ amount, title }),
  });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, coins: data.coins, error: data.error };
}

export async function fetchGameHistoryApi(): Promise<GameRoundResult[]> {
  const authHeader = await ensureAuthHeader();
  if (!authHeader) return [];
  const res = await fetch(apiUrl('/api/games/history'), {
    headers: { Authorization: authHeader },
  });
  if (!res.ok) return [];
  const data = await res.json().catch(() => ({}));
  return Array.isArray(data.rounds) ? data.rounds : [];
}

export async function playGameApi(params: {
  gameId: GameId;
  bet: number;
  choice?: string;
  pickedIndex?: number;
}): Promise<{
  ok: boolean;
  error?: string;
  round?: GameRoundResult;
  coins?: number;
  transaction?: WalletTransaction;
}> {
  const authHeader = await ensureAuthHeader();
  if (!authHeader) return { ok: false, error: 'Session required to play' };
  const res = await fetch(apiUrl('/api/games/play'), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: authHeader,
    },
    body: JSON.stringify(params),
  });
  const data = await res.json().catch(() => ({}));
  return {
    ok: res.ok,
    error: data.error,
    round: data.round,
    coins: typeof data.coins === 'number' ? data.coins : undefined,
    transaction: data.transaction,
  };
}

// ==========================================
// PUBLIC SETTINGS, THEME, REPORTS & SUPER ADMIN APIs
// ==========================================
export async function fetchAdminStatusApi(): Promise<{
  isAdmin: boolean;
  email: string | null;
  emailVerified: boolean;
} | null> {
  try {
    const authHeader = await ensureAuthHeader();
    if (!authHeader) return null;
    const res = await authFetch('/api/auth/admin-status');
    if (!res.ok) return null;
    return safeParseJson<{ isAdmin: boolean; email: string | null; emailVerified: boolean }>(res);
  } catch {
    return null;
  }
}

export async function fetchPublicSettingsApi(): Promise<{
  settings: PublicAppSettings;
  gifts: Array<GiftItem & { enabled?: boolean }>;
  storeItems: StoreCatalogItem[];
} | null> {
  try {
    const res = await fetch(apiUrl('/api/settings/public'));
    if (!res.ok) return null;
    return safeParseJson(res);
  } catch {
    return null;
  }
}

export async function updatePersonalThemeApi(theme: AppThemeId): Promise<{
  ok: boolean;
  error?: string;
  personalTheme?: AppThemeId;
}> {
  const res = await authFetch('/api/profile/theme', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ theme }),
  });
  const data = (await safeParseJson<{ ok?: boolean; error?: string; personalTheme?: AppThemeId }>(res)) || {};
  return { ok: res.ok, error: data.error, personalTheme: data.personalTheme };
}

export async function submitReportApi(params: {
  targetType: 'room' | 'live' | 'user' | 'video';
  targetId: string;
  reason: string;
}): Promise<{ ok: boolean; error?: string; report?: ReportRecord }> {
  const res = await authFetch('/api/reports', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const data = (await safeParseJson<{ ok?: boolean; error?: string; report?: ReportRecord }>(res)) || {};
  return { ok: res.ok, error: data.error, report: data.report };
}

export async function fetchAdminDashboardApi(): Promise<{
  ok: boolean;
  error?: string;
  data?: AdminDashboardData;
}> {
  const res = await authFetch('/api/admin/dashboard');
  const json = await safeParseJson<AdminDashboardData & { error?: string }>(res);
  if (!res.ok) return { ok: false, error: json?.error || `Failed (${res.status})` };
  if (!json) return { ok: false, error: 'Empty dashboard response' };
  return { ok: true, data: json };
}

export async function fetchAdminUsersApi(
  q = '',
  status = 'all',
  page = 1,
  limit = 50
): Promise<{
  ok: boolean;
  status?: number;
  error?: string;
  users: AdminUserRecord[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}> {
  const qs = new URLSearchParams();
  if (q) qs.set('q', q);
  if (status) qs.set('status', status);
  qs.set('page', String(page));
  qs.set('limit', String(limit));
  const res = await authFetch(`/api/admin/users?${qs.toString()}`);
  const json =
    (await safeParseJson<{
      users?: AdminUserRecord[];
      total?: number;
      page?: number;
      limit?: number;
      totalPages?: number;
      error?: string;
    }>(res)) || {};
  return {
    ok: res.ok,
    status: res.status,
    error: json.error || (!res.ok ? `Request failed (HTTP ${res.status})` : undefined),
    users: Array.isArray(json.users) ? json.users : [],
    total: Number(json.total || 0),
    page: Number(json.page || page),
    limit: Number(json.limit || limit),
    totalPages: Math.max(1, Number(json.totalPages || 1)),
  };
}

export async function updateAdminUserApi(
  userId: string,
  updates: Partial<{
    name: string;
    handle: string;
    bio: string;
    city: string;
    countryCode: string;
    verified: boolean;
    adminNotes: string;
  }>
): Promise<{ ok: boolean; error?: string; user?: AdminUserRecord }> {
  const res = await authFetch(`/api/admin/users/${encodeURIComponent(userId)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(updates),
  });
  const json = (await safeParseJson<{ error?: string; user?: AdminUserRecord }>(res)) || {};
  return { ok: res.ok, error: json.error, user: json.user };
}

export async function setAdminUserStatusApi(
  userId: string,
  params: { status: AccountStatus; reason: string; durationHours?: number }
): Promise<{ ok: boolean; error?: string; user?: AdminUserRecord }> {
  const res = await authFetch(`/api/admin/users/${encodeURIComponent(userId)}/status`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const json = (await safeParseJson<{ error?: string; user?: AdminUserRecord }>(res)) || {};
  return { ok: res.ok, error: json.error, user: json.user };
}

export async function adjustAdminWalletApi(params: {
  userId: string;
  mode: 'add' | 'deduct';
  amount: number;
  reason: string;
  idempotencyKey: string;
  createIfMissing?: boolean;
  targetName?: string;
  targetEmail?: string;
}): Promise<{
  ok: boolean;
  error?: string;
  coins?: number;
  duplicate?: boolean;
  transaction?: AdminWalletTransaction;
}> {
  const res = await authFetch('/api/admin/wallet/adjust', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Idempotency-Key': params.idempotencyKey,
    },
    body: JSON.stringify(params),
  });
  const json = (await safeParseJson<{
    error?: string;
    coins?: number;
    duplicate?: boolean;
    transaction?: AdminWalletTransaction;
  }>(res)) || {};
  return {
    ok: res.ok,
    error: json.error || (!res.ok ? `Request failed (HTTP ${res.status})` : undefined),
    coins: json.coins,
    duplicate: Boolean(json.duplicate),
    transaction: json.transaction,
  };
}

export async function fetchAdminWalletTransactionsApi(
  userId = '',
  limit = 150
): Promise<{ ok: boolean; error?: string; transactions: AdminWalletTransaction[]; total: number }> {
  const qs = new URLSearchParams();
  if (userId.trim()) qs.set('userId', userId.trim());
  qs.set('limit', String(limit));
  const res = await authFetch(`/api/admin/wallet/transactions?${qs.toString()}`);
  const json =
    (await safeParseJson<{
      transactions?: AdminWalletTransaction[];
      total?: number;
      error?: string;
    }>(res)) || {};
  return {
    ok: res.ok,
    error: json.error || (!res.ok ? `Failed to load transactions (HTTP ${res.status})` : undefined),
    transactions: Array.isArray(json.transactions) ? json.transactions : [],
    total: Number(json.total || 0),
  };
}

export async function updateAdminVipLevelApi(
  userId: string,
  params: {
    vipLevel: number;
    level: number;
    equippedFrame?: string;
    entryEffect?: string;
    reason?: string;
  }
): Promise<{ ok: boolean; error?: string; user?: AdminUserRecord }> {
  const res = await authFetch(`/api/admin/users/${encodeURIComponent(userId)}/vip-level`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const json = (await safeParseJson<{ error?: string; user?: AdminUserRecord }>(res)) || {};
  return { ok: res.ok, error: json.error, user: json.user };
}

export async function fetchAdminGiftsApi(): Promise<Array<GiftItem & { enabled: boolean }>> {
  const res = await authFetch('/api/admin/gifts');
  if (!res.ok) return [];
  const json = (await safeParseJson<{ gifts?: Array<GiftItem & { enabled: boolean }> }>(res)) || {};
  return Array.isArray(json.gifts) ? json.gifts : [];
}

export async function createAdminGiftApi(
  payload: Omit<GiftItem, 'id'> & { enabled?: boolean }
): Promise<{ ok: boolean; error?: string; gifts?: Array<GiftItem & { enabled: boolean }> }> {
  const res = await authFetch('/api/admin/gifts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const json = (await safeParseJson<{ error?: string; gifts?: Array<GiftItem & { enabled: boolean }> }>(res)) || {};
  return { ok: res.ok, error: json.error, gifts: json.gifts };
}

export async function updateAdminGiftApi(
  id: string,
  payload: Partial<GiftItem & { enabled: boolean }>
): Promise<{ ok: boolean; error?: string; gifts?: Array<GiftItem & { enabled: boolean }> }> {
  const res = await authFetch(`/api/admin/gifts/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const json = (await safeParseJson<{ error?: string; gifts?: Array<GiftItem & { enabled: boolean }> }>(res)) || {};
  return { ok: res.ok, error: json.error, gifts: json.gifts };
}

export async function deleteAdminGiftApi(
  id: string
): Promise<{ ok: boolean; error?: string; gifts?: Array<GiftItem & { enabled: boolean }> }> {
  const res = await authFetch(`/api/admin/gifts/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  const json = (await safeParseJson<{ error?: string; gifts?: Array<GiftItem & { enabled: boolean }> }>(res)) || {};
  return { ok: res.ok, error: json.error, gifts: json.gifts };
}

export async function fetchAdminActiveRoomsApi(): Promise<{
  liveStreams: ServerLiveStream[];
  partyRooms: ServerRoom[];
}> {
  const res = await authFetch('/api/admin/rooms');
  if (!res.ok) return { liveStreams: [], partyRooms: [] };
  const json = (await safeParseJson<{ liveStreams?: ServerLiveStream[]; partyRooms?: ServerRoom[] }>(res)) || {};
  return {
    liveStreams: Array.isArray(json.liveStreams) ? json.liveStreams : [],
    partyRooms: Array.isArray(json.partyRooms) ? json.partyRooms : [],
  };
}

export async function adminForceEndLiveApi(id: string): Promise<{ ok: boolean; error?: string }> {
  const res = await authFetch(`/api/admin/live/${encodeURIComponent(id)}/end`, { method: 'POST' });
  const json = (await safeParseJson<{ error?: string }>(res)) || {};
  return { ok: res.ok, error: json.error };
}

export async function adminForceEndRoomApi(id: string): Promise<{ ok: boolean; error?: string }> {
  const res = await authFetch(`/api/admin/rooms/${encodeURIComponent(id)}/end`, { method: 'POST' });
  const json = (await safeParseJson<{ error?: string }>(res)) || {};
  return { ok: res.ok, error: json.error };
}

export async function fetchAdminStoreApi(): Promise<StoreCatalogItem[]> {
  const res = await authFetch('/api/admin/store');
  if (!res.ok) return [];
  const json = (await safeParseJson<{ items?: StoreCatalogItem[] }>(res)) || {};
  return Array.isArray(json.items) ? json.items : [];
}

export async function createAdminStoreItemApi(
  payload: Omit<StoreCatalogItem, 'id'>
): Promise<{ ok: boolean; error?: string; items?: StoreCatalogItem[] }> {
  const res = await authFetch('/api/admin/store', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const json = (await safeParseJson<{ error?: string; items?: StoreCatalogItem[] }>(res)) || {};
  return { ok: res.ok, error: json.error, items: json.items };
}

export async function updateAdminStoreItemApi(
  id: string,
  payload: Partial<StoreCatalogItem>
): Promise<{ ok: boolean; error?: string; items?: StoreCatalogItem[] }> {
  const res = await authFetch(`/api/admin/store/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const json = (await safeParseJson<{ error?: string; items?: StoreCatalogItem[] }>(res)) || {};
  return { ok: res.ok, error: json.error, items: json.items };
}

export async function deleteAdminStoreItemApi(
  id: string
): Promise<{ ok: boolean; error?: string; items?: StoreCatalogItem[] }> {
  const res = await authFetch(`/api/admin/store/${encodeURIComponent(id)}`, { method: 'DELETE' });
  const json = (await safeParseJson<{ error?: string; items?: StoreCatalogItem[] }>(res)) || {};
  return { ok: res.ok, error: json.error, items: json.items };
}

export async function fetchAdminNotificationsApi(): Promise<AdminNotificationBroadcast[]> {
  const res = await authFetch('/api/admin/notifications');
  if (!res.ok) return [];
  const json = (await safeParseJson<{ broadcasts?: AdminNotificationBroadcast[] }>(res)) || {};
  return Array.isArray(json.broadcasts) ? json.broadcasts : [];
}

export async function sendAdminNotificationApi(params: {
  targetMode: 'all' | 'vip' | 'uids';
  minVipLevel?: number;
  targetUids?: string[];
  title: string;
  message: string;
}): Promise<{ ok: boolean; error?: string; broadcast?: AdminNotificationBroadcast }> {
  const res = await authFetch('/api/admin/notifications/send', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const json = (await safeParseJson<{ error?: string; broadcast?: AdminNotificationBroadcast }>(res)) || {};
  return { ok: res.ok, error: json.error, broadcast: json.broadcast };
}

export async function fetchAdminReportsApi(status = 'all'): Promise<ReportRecord[]> {
  const res = await authFetch(`/api/admin/reports?status=${encodeURIComponent(status)}`);
  if (!res.ok) return [];
  const json = (await safeParseJson<{ reports?: ReportRecord[] }>(res)) || {};
  return Array.isArray(json.reports) ? json.reports : [];
}

export async function resolveAdminReportApi(
  id: string,
  params: { status: 'reviewed' | 'dismissed'; resolutionNote?: string }
): Promise<{ ok: boolean; error?: string; report?: ReportRecord }> {
  const res = await authFetch(`/api/admin/reports/${encodeURIComponent(id)}/resolve`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const json = (await safeParseJson<{ error?: string; report?: ReportRecord }>(res)) || {};
  return { ok: res.ok, error: json.error, report: json.report };
}

export async function fetchAdminSettingsApi(): Promise<PublicAppSettings | null> {
  const res = await authFetch('/api/admin/settings');
  if (!res.ok) return null;
  const json = (await safeParseJson<{ settings?: PublicAppSettings }>(res)) || {};
  return json.settings || null;
}

export async function updateAdminSettingsApi(
  updates: Partial<PublicAppSettings>
): Promise<{ ok: boolean; error?: string; settings?: PublicAppSettings }> {
  const res = await authFetch('/api/admin/settings', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(updates),
  });
  const json = (await safeParseJson<{ error?: string; settings?: PublicAppSettings }>(res)) || {};
  return { ok: res.ok, error: json.error, settings: json.settings };
}

export async function fetchAdminAuditApi(): Promise<{
  adminEntries: AdminAuditEntry[];
  systemEntries: AdminDashboardData['recentSystemEvents'];
}> {
  const res = await authFetch('/api/admin/audit');
  if (!res.ok) return { adminEntries: [], systemEntries: [] };
  const json = (await safeParseJson<{
    adminEntries?: AdminAuditEntry[];
    systemEntries?: AdminDashboardData['recentSystemEvents'];
  }>(res)) || {};
  return {
    adminEntries: Array.isArray(json.adminEntries) ? json.adminEntries : [],
    systemEntries: Array.isArray(json.systemEntries) ? json.systemEntries : [],
  };
}

// ==========================================
// PROGRAM ROLES (ADMIN / CP / GENC — SEPARATE)
// ==========================================
export async function fetchUserProgramRolesApi(): Promise<UserProgramRoles | null> {
  try {
    const res = await authFetch('/api/auth/roles');
    if (!res.ok) return null;
    return await safeParseJson<UserProgramRoles>(res);
  } catch {
    return null;
  }
}

// ==========================================
// CP PROGRAM API (STRICTLY SEPARATE FROM GENC)
// ==========================================
export async function applyForCpApi(params: {
  name?: string;
  email?: string;
  representativeName?: string;
  representativeContact?: string;
  note: string;
}): Promise<{ ok: boolean; error?: string; application?: CpApplication }> {
  const res = await authFetch('/api/cp/apply', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const json = (await safeParseJson<{ error?: string; application?: CpApplication }>(res)) || {};
  return { ok: res.ok, error: json.error, application: json.application };
}

export async function fetchMyCpStatusApi(): Promise<{
  profile: CpProfile | null;
  application: CpApplication | null;
}> {
  const res = await authFetch('/api/cp/me');
  if (!res.ok) return { profile: null, application: null };
  const json = (await safeParseJson<{ profile?: CpProfile | null; application?: CpApplication | null }>(res)) || {};
  return { profile: json.profile ?? null, application: json.application ?? null };
}

export async function fetchCpDashboardApi(): Promise<{
  ok: boolean;
  error?: string;
  data?: CpDashboardData;
}> {
  const res = await authFetch('/api/cp/dashboard');
  const json = await safeParseJson<CpDashboardData & { error?: string }>(res);
  if (!res.ok) return { ok: false, error: json?.error || `Failed (${res.status})` };
  return { ok: true, data: json || undefined };
}

export async function reviewAdminCpApplicationApi(
  id: string,
  params: { decision: 'approve' | 'reject'; reviewNote?: string }
): Promise<{ ok: boolean; error?: string; application?: CpApplication; profile?: CpProfile | null }> {
  const res = await authFetch(`/api/admin/cp/applications/${encodeURIComponent(id)}/review`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const json = (await safeParseJson<{ error?: string; application?: CpApplication; profile?: CpProfile | null }>(res)) || {};
  return { ok: res.ok, error: json.error, application: json.application, profile: json.profile };
}

export async function createAdminCpProfileApi(params: {
  userId: string;
  name: string;
  email?: string;
  code?: string;
  representativeName?: string;
  representativeContact?: string;
  assignedAgencyIds?: string[];
  managedUserIds?: string[];
  notes?: string;
}): Promise<{ ok: boolean; error?: string; profile?: CpProfile }> {
  const res = await authFetch('/api/admin/cp/profiles', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const json = (await safeParseJson<{ error?: string; profile?: CpProfile }>(res)) || {};
  return { ok: res.ok, error: json.error, profile: json.profile };
}

export async function updateAdminCpProfileApi(
  id: string,
  params: Partial<Pick<CpProfile, 'name' | 'email' | 'representativeName' | 'representativeContact' | 'notes' | 'assignedAgencyIds' | 'managedUserIds'>>
): Promise<{ ok: boolean; error?: string; profile?: CpProfile }> {
  const res = await authFetch(`/api/admin/cp/profiles/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const json = (await safeParseJson<{ error?: string; profile?: CpProfile }>(res)) || {};
  return { ok: res.ok, error: json.error, profile: json.profile };
}

export async function setAdminCpStatusApi(
  id: string,
  status: ProgramStatus,
  reason?: string
): Promise<{ ok: boolean; error?: string; profile?: CpProfile }> {
  const res = await authFetch(`/api/admin/cp/profiles/${encodeURIComponent(id)}/status`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status, reason }),
  });
  const json = (await safeParseJson<{ error?: string; profile?: CpProfile }>(res)) || {};
  return { ok: res.ok, error: json.error, profile: json.profile };
}

export async function recordAdminCpCommissionApi(params: {
  cpId: string;
  amount: number;
  currency: 'COINS' | 'USD';
  status: 'pending_confirmation' | 'recorded';
  reference?: string;
  note: string;
}): Promise<{ ok: boolean; error?: string; commission?: CpCommissionRecord; profile?: CpProfile }> {
  const res = await authFetch('/api/admin/cp/commissions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const json = (await safeParseJson<{ error?: string; commission?: CpCommissionRecord; profile?: CpProfile }>(res)) || {};
  return { ok: res.ok, error: json.error, commission: json.commission, profile: json.profile };
}

export async function fetchAdminCpAuditApi(): Promise<CpAuditEntry[]> {
  const res = await authFetch('/api/admin/cp/audit');
  if (!res.ok) return [];
  const json = (await safeParseJson<{ entries?: CpAuditEntry[] }>(res)) || {};
  return Array.isArray(json.entries) ? json.entries : [];
}

// ==========================================
// GENC PROGRAM & AGENCY LISTING API (STRICTLY SEPARATE FROM CP)
// ==========================================
export async function applyForGenCApi(params: {
  name?: string;
  email?: string;
  region?: string;
  note: string;
}): Promise<{ ok: boolean; error?: string; application?: GenCApplication }> {
  const res = await authFetch('/api/genc/apply', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const json = (await safeParseJson<{ error?: string; application?: GenCApplication }>(res)) || {};
  return { ok: res.ok, error: json.error, application: json.application };
}

export async function fetchMyGenCStatusApi(): Promise<{
  profile: GenCProfile | null;
  application: GenCApplication | null;
}> {
  const res = await authFetch('/api/genc/me');
  if (!res.ok) return { profile: null, application: null };
  const json = (await safeParseJson<{ profile?: GenCProfile | null; application?: GenCApplication | null }>(res)) || {};
  return { profile: json.profile ?? null, application: json.application ?? null };
}

export async function fetchGenCAgenciesDirectoryApi(params: {
  q?: string;
  region?: string;
  status?: string;
} = {}): Promise<GenCAgencyRecord[]> {
  const qs = new URLSearchParams();
  if (params.q) qs.set('q', params.q);
  if (params.region && params.region !== 'all') qs.set('region', params.region);
  if (params.status) qs.set('status', params.status);
  const res = await authFetch(`/api/genc/agencies${qs.toString() ? `?${qs.toString()}` : ''}`);
  if (!res.ok) return [];
  const json = (await safeParseJson<{ agencies?: GenCAgencyRecord[] }>(res)) || {};
  return Array.isArray(json.agencies) ? json.agencies : [];
}

export async function fetchPublicAgenciesDirectoryApi(params: {
  q?: string;
  region?: string;
} = {}): Promise<{
  ok: boolean;
  error?: string;
  agencies: GenCAgencyRecord[];
  total: number;
}> {
  const qs = new URLSearchParams();
  qs.set('status', 'active');
  if (params.q?.trim()) qs.set('q', params.q.trim());
  if (params.region && params.region !== 'all') qs.set('region', params.region);
  try {
    // Public directory intentionally omits bearer auth so private representative contact is never exposed here
    const res = await fetch(apiUrl(`/api/genc/agencies?${qs.toString()}`));
    const json =
      (await safeParseJson<{ agencies?: GenCAgencyRecord[]; total?: number; error?: string }>(res)) || {};
    if (!res.ok) {
      return {
        ok: false,
        error: json.error || `Unable to load agencies (${res.status})`,
        agencies: [],
        total: 0,
      };
    }
    const list = Array.isArray(json.agencies)
      ? json.agencies.filter((a) => a.status === 'active')
      : [];
    return {
      ok: true,
      agencies: list,
      total: typeof json.total === 'number' ? json.total : list.length,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Network error loading agencies',
      agencies: [],
      total: 0,
    };
  }
}

export async function fetchGenCDashboardApi(): Promise<{
  ok: boolean;
  error?: string;
  data?: GenCDashboardData;
}> {
  const res = await authFetch('/api/genc/dashboard');
  const json = await safeParseJson<GenCDashboardData & { error?: string }>(res);
  if (!res.ok) return { ok: false, error: json?.error || `Failed (${res.status})` };
  return { ok: true, data: json || undefined };
}

export async function createGenCAgencyApi(params: {
  name: string;
  agencyCode?: string;
  logoUrl?: string;
  ownerUid?: string;
  ownerName?: string;
  representativeName?: string;
  representativeContact?: string;
  region?: string;
  memberCount?: number;
  hostsCount?: number;
  activeRoomsCount?: number;
  performanceScore?: number;
  monthlyPoints?: number;
  assignedGenCId?: string;
  assignedCpId?: string;
  notes?: string;
}): Promise<{ ok: boolean; error?: string; agency?: GenCAgencyRecord }> {
  const res = await authFetch('/api/genc/agencies', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const json = (await safeParseJson<{ error?: string; agency?: GenCAgencyRecord }>(res)) || {};
  return { ok: res.ok, error: json.error, agency: json.agency };
}

export async function updateGenCAgencyApi(
  id: string,
  params: Partial<GenCAgencyRecord>
): Promise<{ ok: boolean; error?: string; agency?: GenCAgencyRecord }> {
  const res = await authFetch(`/api/genc/agencies/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const json = (await safeParseJson<{ error?: string; agency?: GenCAgencyRecord }>(res)) || {};
  return { ok: res.ok, error: json.error, agency: json.agency };
}

export async function setGenCAgencyStatusApi(
  id: string,
  status: ProgramStatus,
  reason?: string
): Promise<{ ok: boolean; error?: string; agency?: GenCAgencyRecord }> {
  const res = await authFetch(`/api/genc/agencies/${encodeURIComponent(id)}/status`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status, reason }),
  });
  const json = (await safeParseJson<{ error?: string; agency?: GenCAgencyRecord }>(res)) || {};
  return { ok: res.ok, error: json.error, agency: json.agency };
}

export async function reviewAdminGenCApplicationApi(
  id: string,
  params: { decision: 'approve' | 'reject'; reviewNote?: string }
): Promise<{ ok: boolean; error?: string; application?: GenCApplication; profile?: GenCProfile | null }> {
  const res = await authFetch(`/api/admin/genc/applications/${encodeURIComponent(id)}/review`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const json = (await safeParseJson<{ error?: string; application?: GenCApplication; profile?: GenCProfile | null }>(res)) || {};
  return { ok: res.ok, error: json.error, application: json.application, profile: json.profile };
}

export async function createAdminGenCProfileApi(params: {
  userId: string;
  name: string;
  email?: string;
  code?: string;
  assignedAgencyIds?: string[];
  notes?: string;
}): Promise<{ ok: boolean; error?: string; profile?: GenCProfile }> {
  const res = await authFetch('/api/admin/genc/profiles', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const json = (await safeParseJson<{ error?: string; profile?: GenCProfile }>(res)) || {};
  return { ok: res.ok, error: json.error, profile: json.profile };
}

export async function updateAdminGenCProfileApi(
  id: string,
  params: Partial<Pick<GenCProfile, 'name' | 'email' | 'notes' | 'assignedAgencyIds'>>
): Promise<{ ok: boolean; error?: string; profile?: GenCProfile }> {
  const res = await authFetch(`/api/admin/genc/profiles/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const json = (await safeParseJson<{ error?: string; profile?: GenCProfile }>(res)) || {};
  return { ok: res.ok, error: json.error, profile: json.profile };
}

export async function setAdminGenCStatusApi(
  id: string,
  status: ProgramStatus,
  reason?: string
): Promise<{ ok: boolean; error?: string; profile?: GenCProfile }> {
  const res = await authFetch(`/api/admin/genc/profiles/${encodeURIComponent(id)}/status`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status, reason }),
  });
  const json = (await safeParseJson<{ error?: string; profile?: GenCProfile }>(res)) || {};
  return { ok: res.ok, error: json.error, profile: json.profile };
}

export async function fetchAdminGenCAuditApi(): Promise<GenCAuditEntry[]> {
  const res = await authFetch('/api/admin/genc/audit');
  if (!res.ok) return [];
  const json = (await safeParseJson<{ entries?: GenCAuditEntry[] }>(res)) || {};
  return Array.isArray(json.entries) ? json.entries : [];
}

