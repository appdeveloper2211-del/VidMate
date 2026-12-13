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
import type {
  DirectMessage,
  GameId,
  GameRoundResult,
  InboxThread,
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

const BACKEND_BASE = (import.meta.env.VITE_BACKEND_URL || '').replace(/\/$/, '');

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

  es.addEventListener('streams_updated', onStreams);
  es.addEventListener('stream_updated', onStream);
  es.addEventListener('rooms_updated', onRooms);
  es.addEventListener('room_updated', onRoom);

  return () => {
    if (!es) return;
    es.removeEventListener('streams_updated', onStreams);
    es.removeEventListener('stream_updated', onStream);
    es.removeEventListener('rooms_updated', onRooms);
    es.removeEventListener('room_updated', onRoom);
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
    const serverError =
      data && typeof data.error === 'string' && data.error.trim()
        ? data.error.trim()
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
    return {
      ok: false,
      status: res.status,
      error: data?.error || `Unable to start live room on server (${res.status}).`,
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
