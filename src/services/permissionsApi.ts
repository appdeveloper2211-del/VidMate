import { CoHostGrants, SystemRole } from '../../server';

export type { SystemRole, CoHostGrants };

let activeBearerToken: string | null = null;

export async function createBackendSession(params: {
  userId: string;
  username: string;
  role: SystemRole;
  coHostGrants?: Partial<CoHostGrants>;
  guestApproved?: boolean;
}) {
  const res = await fetch('/api/auth/session', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  if (!res.ok) {
    throw new Error('Failed to create role session');
  }
  const data = await res.json();
  activeBearerToken = data.token;
  return data as {
    token: string;
    userId: string;
    username: string;
    role: SystemRole;
    coHostGrants: CoHostGrants;
    guestApproved: boolean;
  };
}

export async function createOwnLiveStream(
  title: string,
  coverTheme = 'Crimson Studio'
): Promise<{ id: string } | null> {
  if (!activeBearerToken) return null;
  const res = await fetch('/api/live/streams', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${activeBearerToken}`,
    },
    body: JSON.stringify({ title, coverTheme }),
  });
  if (!res.ok) return null;
  const data = await res.json().catch(() => null);
  return data?.stream || null;
}

export async function dispatchLiveAction(
  streamId: string,
  action: string,
  payload: Record<string, unknown> = {}
): Promise<{ ok: boolean; status: number; error?: string; stream?: unknown }> {
  if (!activeBearerToken) {
    await createBackendSession({
      userId: 'viewer-default',
      username: 'Viewer',
      role: 'VIEWER',
    });
  }

  const res = await fetch(`/api/live/streams/${encodeURIComponent(streamId)}/action`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${activeBearerToken}`,
    },
    body: JSON.stringify({ action, ...payload }),
  });

  const data = await res.json().catch(() => ({}));
  return {
    ok: res.ok,
    status: res.status,
    error: data.error,
    stream: data.stream,
  };
}

export async function createServerRoom(params: {
  title: string;
  roomType: string;
  privacy: 'Public' | 'Private' | 'Friends Only';
}): Promise<{ id: string; roomCode: string } | null> {
  if (!activeBearerToken) return null;
  const res = await fetch('/api/rooms', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${activeBearerToken}`,
    },
    body: JSON.stringify(params),
  });
  if (!res.ok) return null;
  const data = await res.json().catch(() => null);
  return data?.room || null;
}

export async function dispatchRoomControl(
  roomId: string,
  action: string,
  payload: Record<string, unknown> = {}
): Promise<{ ok: boolean; status: number; error?: string }> {
  if (!activeBearerToken) {
    await createBackendSession({
      userId: '10293847',
      username: 'Sania Khan',
      role: 'HOST',
    });
  }

  const res = await fetch(`/api/rooms/${encodeURIComponent(roomId)}/control`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${activeBearerToken}`,
    },
    body: JSON.stringify({ action, ...payload }),
  });

  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, error: data.error };
}
