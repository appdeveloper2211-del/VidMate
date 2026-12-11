import crypto from 'crypto';
import express, { Request, Response, NextFunction } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export type SystemRole = 'HOST' | 'CO_HOST' | 'MODERATOR' | 'VIEWER' | 'GUEST';

export interface CoHostGrants {
  canManageMics: boolean;
  canManageGuests: boolean;
  canModerateChat: boolean;
  canEditTitle: boolean;
}

export interface SessionRecord {
  token: string;
  userId: string;
  username: string;
  role: SystemRole;
  coHostGrants: CoHostGrants;
  guestApproved: boolean;
}

export interface ServerLiveStream {
  id: string;
  hostId: string;
  hostName: string;
  category: 'Following' | 'Popular';
  title: string;
  coverTheme: string;
  viewers: number;
  likes: number;
  isLive: boolean;
  guestRequests: { userId: string; username: string }[];
  approvedGuests: { userId: string; username: string; muted: boolean; camOn: boolean }[];
  mutedUsers: string[];
  blockedUsers: string[];
}

export interface ServerRoom {
  id: string;
  roomCode: string;
  title: string;
  roomType: string;
  privacy: 'Public' | 'Private' | 'Friends Only';
  hostId: string;
  hostName: string;
  membersCount: number;
  level: number;
  vipBadge: string;
  chatEnabled: boolean;
  giftsEnabled: boolean;
  lockedSeats: number[];
  mutedUsers: string[];
  bannedUsers: string[];
}

const SESSION_SECRET =
  process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

const sessions = new Map<string, SessionRecord>();

function signToken(payload: string): string {
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('hex')
    .slice(0, 16);
  return `${payload}.${sig}`;
}

// Authoritative server-side stores (strictly separated: Live Streams vs Rooms)
const liveStreams = new Map<string, ServerLiveStream>([
  [
    'stream-sania',
    {
      id: 'stream-sania',
      hostId: '10293847',
      hostName: 'Sania Khan',
      category: 'Following',
      title: 'Royal Evening Showdown ❤️',
      coverTheme: 'Crimson Studio',
      viewers: 12840,
      likes: 256800,
      isLive: true,
      guestRequests: [
        { userId: 'u-ali', username: 'Ali_Raj' },
        { userId: 'u-zain', username: 'Zain' },
      ],
      approvedGuests: [],
      mutedUsers: [],
      blockedUsers: [],
    },
  ],
  [
    'stream-ayesha',
    {
      id: 'stream-ayesha',
      hostId: '7741209',
      hostName: 'Ayesha Khan',
      category: 'Popular',
      title: 'Midnight Glam & Q&A ✨',
      coverTheme: 'Golden Glow',
      viewers: 9420,
      likes: 184200,
      isLive: true,
      guestRequests: [],
      approvedGuests: [],
      mutedUsers: [],
      blockedUsers: [],
    },
  ],
  [
    'stream-ali',
    {
      id: 'stream-ali',
      hostId: '4491021',
      hostName: 'Ali_Raj',
      category: 'Popular',
      title: 'Pro Studio Beats & Live Talk 🔥',
      coverTheme: 'Neon Pulse',
      viewers: 8710,
      likes: 92400,
      isLive: true,
      guestRequests: [],
      approvedGuests: [],
      mutedUsers: [],
      blockedUsers: [],
    },
  ],
  [
    'stream-mehak',
    {
      id: 'stream-mehak',
      hostId: '5512890',
      hostName: 'Mehak 💕',
      category: 'Following',
      title: 'Acoustic Night & Live Requests 🎵',
      coverTheme: 'Velvet Gold',
      viewers: 6150,
      likes: 74100,
      isLive: true,
      guestRequests: [],
      approvedGuests: [],
      mutedUsers: [],
      blockedUsers: [],
    },
  ],
]);

const roomsStore = new Map<string, ServerRoom>([
  [
    'r1',
    {
      id: 'r1',
      roomCode: '768943',
      title: '💜 Friends Party Room 💜',
      roomType: 'Party Room',
      privacy: 'Public',
      hostId: '10293847',
      hostName: 'Sania Khan',
      membersCount: 245,
      level: 100,
      vipBadge: 'VIP 5',
      chatEnabled: true,
      giftsEnabled: true,
      lockedSeats: [8, 9, 10],
      mutedUsers: [],
      bannedUsers: [],
    },
  ],
  [
    'r2',
    {
      id: 'r2',
      roomCode: '542190',
      title: 'Music Party Room 🎵',
      roomType: 'Music Room',
      privacy: 'Public',
      hostId: '5512890',
      hostName: 'Mehak 💕',
      membersCount: 128,
      level: 72,
      vipBadge: 'VIP 3',
      chatEnabled: true,
      giftsEnabled: true,
      lockedSeats: [9, 10],
      mutedUsers: [],
      bannedUsers: [],
    },
  ],
  [
    'r3',
    {
      id: 'r3',
      roomCode: '883120',
      title: 'Urdu Shayari Room 🎤',
      roomType: 'Audio Room',
      privacy: 'Public',
      hostId: '3094812',
      hostName: 'Zain',
      membersCount: 246,
      level: 85,
      vipBadge: 'VIP 4',
      chatEnabled: true,
      giftsEnabled: true,
      lockedSeats: [10],
      mutedUsers: [],
      bannedUsers: [],
    },
  ],
  [
    'r4',
    {
      id: 'r4',
      roomCode: '991244',
      title: 'Gaming Squad PK 🎮',
      roomType: 'Gaming Room',
      privacy: 'Private',
      hostId: '4491021',
      hostName: 'Ali_Raj',
      membersCount: 71,
      level: 90,
      vipBadge: 'VIP 4',
      chatEnabled: true,
      giftsEnabled: true,
      lockedSeats: [8, 9, 10],
      mutedUsers: [],
      bannedUsers: [],
    },
  ],
  [
    'r5',
    {
      id: 'r5',
      roomCode: '619204',
      title: 'VIP Friends Lounge 💜',
      roomType: 'Private Room',
      privacy: 'Friends Only',
      hostId: '7741209',
      hostName: 'Ayesha Khan',
      membersCount: 64,
      level: 94,
      vipBadge: 'VIP 5',
      chatEnabled: true,
      giftsEnabled: true,
      lockedSeats: [8, 9, 10],
      mutedUsers: [],
      bannedUsers: [],
    },
  ],
  [
    'r6',
    {
      id: 'r6',
      roomCode: '305812',
      title: 'Midnight Chat & Chill ✨',
      roomType: 'Public Room',
      privacy: 'Public',
      hostId: '3094812',
      hostName: 'Zain',
      membersCount: 112,
      level: 78,
      vipBadge: 'VIP 3',
      chatEnabled: true,
      giftsEnabled: true,
      lockedSeats: [9, 10],
      mutedUsers: [],
      bannedUsers: [],
    },
  ],
]);

// Helper to check Live Stream Role Permissions on the Server
function canPerformLiveAction(
  session: SessionRecord,
  stream: ServerLiveStream,
  action: string
): { allowed: boolean; reason?: string } {
  const viewerActions = new Set([
    'follow',
    'like',
    'comment',
    'gift',
    'share',
    'request_guest',
    'report',
    'block_host',
  ]);

  if (viewerActions.has(action)) {
    if (stream.blockedUsers.includes(session.userId)) {
      return { allowed: false, reason: 'You are blocked from this livestream' };
    }
    return { allowed: true };
  }

  // Host has full control ONLY over their own livestream (or session with HOST role for this stream)
  if (session.role === 'HOST') {
    if (stream.hostId !== session.userId && action !== 'start_own_live') {
      return {
        allowed: false,
        reason: 'Forbidden: Hosts can only control their own livestream',
      };
    }
    return { allowed: true };
  }

  // Co-Host: ONLY permissions explicitly granted by the Host
  if (session.role === 'CO_HOST') {
    const g = session.coHostGrants;
    if (action === 'toggle_mic' && g.canManageMics) return { allowed: true };
    if ((action === 'accept_guest' || action === 'reject_guest' || action === 'remove_guest') && g.canManageGuests) {
      return { allowed: true };
    }
    if ((action === 'mute_viewer' || action === 'remove_viewer') && g.canModerateChat) {
      return { allowed: true };
    }
    if (action === 'update_title' && g.canEditTitle) return { allowed: true };
    return {
      allowed: false,
      reason: `Forbidden: Co-Host lacks explicit grant for "${action}"`,
    };
  }

  // Moderator: Authorized moderation tools ONLY
  if (session.role === 'MODERATOR') {
    const modAllowed = new Set(['mute_viewer', 'block_viewer', 'remove_viewer', 'delete_comment']);
    if (modAllowed.has(action)) return { allowed: true };
    return {
      allowed: false,
      reason: `Forbidden: Moderators cannot perform "${action}"`,
    };
  }

  // Guest: Camera & Mic access ONLY after Host approves their request
  if (session.role === 'GUEST') {
    const isApproved =
      session.guestApproved ||
      stream.approvedGuests.some((g) => g.userId === session.userId);
    if ((action === 'guest_camera' || action === 'guest_mic') && isApproved) {
      return { allowed: true };
    }
    return {
      allowed: false,
      reason: isApproved
        ? `Forbidden: Guests cannot perform "${action}"`
        : 'Forbidden: Guest camera/mic requires Host approval first',
    };
  }

  // VIEWER: Viewing & interaction permissions only
  return {
    allowed: false,
    reason: `Forbidden: Viewer role cannot perform Host/Moderator action "${action}"`,
  };
}

// Helper to check Room Role Permissions on the Server
function canPerformRoomAction(
  session: SessionRecord,
  action: string
): { allowed: boolean; reason?: string } {
  const guestAllowed = new Set(['join', 'chat', 'gift', 'request_seat']);
  if (guestAllowed.has(action)) return { allowed: true };

  if (session.role === 'HOST') return { allowed: true };
  if (session.role === 'CO_HOST') {
    if (action === 'mute_mic' && session.coHostGrants.canManageMics) return { allowed: true };
    if (action === 'manage_seat' && session.coHostGrants.canManageGuests) return { allowed: true };
    if (action === 'moderate' && session.coHostGrants.canModerateChat) return { allowed: true };
    return { allowed: false, reason: `Forbidden: Co-Host lacks grant for "${action}"` };
  }
  if (session.role === 'MODERATOR') {
    if (action === 'moderate' || action === 'mute_mic') return { allowed: true };
    return { allowed: false, reason: `Forbidden: Moderator cannot perform "${action}"` };
  }
  return {
    allowed: false,
    reason: `Forbidden: ${session.role} cannot perform Room Host action "${action}"`,
  };
}

interface AuthedRequest extends Request {
  vmSession?: SessionRecord;
}

function requireSession(req: AuthedRequest, res: Response, next: NextFunction) {
  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  const record = token ? sessions.get(token) : undefined;
  if (!record) {
    res.status(401).json({ error: 'Unauthorized: valid session token required' });
    return;
  }
  req.vmSession = record;
  next();
}

export function createApp() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // Create or switch authenticated role session (stored server-side, returned as Bearer token)
  app.post('/api/auth/session', (req: Request, res: Response) => {
    const rawUserId = String(req.body?.userId || '10293847').slice(0, 40);
    const rawName = String(req.body?.username || 'Sania Khan').slice(0, 50);
    const requestedRole = String(req.body?.role || 'VIEWER').toUpperCase();
    const validRoles: SystemRole[] = ['HOST', 'CO_HOST', 'MODERATOR', 'VIEWER', 'GUEST'];
    const role: SystemRole = validRoles.includes(requestedRole as SystemRole)
      ? (requestedRole as SystemRole)
      : 'VIEWER';

    const coHostGrants: CoHostGrants = {
      canManageMics: Boolean(req.body?.coHostGrants?.canManageMics),
      canManageGuests: Boolean(req.body?.coHostGrants?.canManageGuests),
      canModerateChat: Boolean(req.body?.coHostGrants?.canModerateChat),
      canEditTitle: Boolean(req.body?.coHostGrants?.canEditTitle),
    };

    const guestApproved = Boolean(req.body?.guestApproved);
    const token = signToken(`${rawUserId}:${Date.now()}:${crypto.randomBytes(6).toString('hex')}`);
    const record: SessionRecord = {
      token,
      userId: rawUserId,
      username: rawName,
      role,
      coHostGrants,
      guestApproved,
    };
    sessions.set(token, record);
    res.json({
      token,
      userId: record.userId,
      username: record.username,
      role: record.role,
      coHostGrants: record.coHostGrants,
      guestApproved: record.guestApproved,
    });
  });

  // ==========================================
  // VIDEO LIVE API (Strictly Video Livestreams Only)
  // ==========================================
  app.get('/api/live/streams', (_req: Request, res: Response) => {
    res.json({ streams: Array.from(liveStreams.values()) });
  });

  app.post('/api/live/streams', requireSession, (req: AuthedRequest, res: Response) => {
    const session = req.vmSession!;
    if (session.role !== 'HOST') {
      res.status(403).json({ error: 'Forbidden: Only a Host session can start a broadcast' });
      return;
    }
    const id = `stream-${Date.now()}`;
    const stream: ServerLiveStream = {
      id,
      hostId: session.userId,
      hostName: session.username,
      category: 'Popular',
      title: String(req.body?.title || 'Live Broadcast ❤️').slice(0, 80),
      coverTheme: String(req.body?.coverTheme || 'Crimson Studio').slice(0, 40),
      viewers: 1,
      likes: 0,
      isLive: true,
      guestRequests: [],
      approvedGuests: [],
      mutedUsers: [],
      blockedUsers: [],
    };
    liveStreams.set(id, stream);
    res.status(201).json({ stream });
  });

  app.post('/api/live/streams/:id/action', requireSession, (req: AuthedRequest, res: Response) => {
    const session = req.vmSession!;
    const stream = liveStreams.get(String(req.params.id));
    if (!stream) {
      res.status(404).json({ error: 'Livestream not found' });
      return;
    }

    const action = String(req.body?.action || '');
    const check = canPerformLiveAction(session, stream, action);
    if (!check.allowed) {
      res.status(403).json({ error: check.reason, role: session.role, action });
      return;
    }

    // Apply authorized state mutations
    if (action === 'like') stream.likes += 1;
    if (action === 'end_live') stream.isLive = false;
    if (action === 'start_own_live') stream.isLive = true;
    if (action === 'update_title' && req.body?.title) {
      stream.title = String(req.body.title).slice(0, 80);
    }
    if (action === 'request_guest') {
      if (!stream.guestRequests.some((r) => r.userId === session.userId)) {
        stream.guestRequests.push({ userId: session.userId, username: session.username });
      }
    }
    if (action === 'accept_guest') {
      const targetId = String(req.body?.targetUserId || '');
      const targetName = String(req.body?.targetUsername || 'Guest');
      stream.guestRequests = stream.guestRequests.filter((r) => r.userId !== targetId);
      if (!stream.approvedGuests.some((g) => g.userId === targetId)) {
        stream.approvedGuests.push({
          userId: targetId,
          username: targetName,
          muted: false,
          camOn: true,
        });
      }
      // Also upgrade matching guest sessions if active
      sessions.forEach((s) => {
        if (s.userId === targetId) s.guestApproved = true;
      });
    }
    if (action === 'reject_guest') {
      const targetId = String(req.body?.targetUserId || '');
      stream.guestRequests = stream.guestRequests.filter((r) => r.userId !== targetId);
    }
    if (action === 'remove_guest') {
      const targetId = String(req.body?.targetUserId || '');
      stream.approvedGuests = stream.approvedGuests.filter((g) => g.userId !== targetId);
      sessions.forEach((s) => {
        if (s.userId === targetId) s.guestApproved = false;
      });
    }
    if (action === 'mute_viewer' && req.body?.targetUserId) {
      const tid = String(req.body.targetUserId);
      if (!stream.mutedUsers.includes(tid)) stream.mutedUsers.push(tid);
    }
    if (action === 'block_viewer' && req.body?.targetUserId) {
      const tid = String(req.body.targetUserId);
      if (!stream.blockedUsers.includes(tid)) stream.blockedUsers.push(tid);
    }

    res.json({ ok: true, action, role: session.role, stream });
  });

  // ==========================================
  // ROOMS API (Strictly Rooms Only — Never Video Live Feed)
  // ==========================================
  app.get('/api/rooms', (_req: Request, res: Response) => {
    res.json({ rooms: Array.from(roomsStore.values()) });
  });

  app.post('/api/rooms', requireSession, (req: AuthedRequest, res: Response) => {
    const session = req.vmSession!;
    const id = `r-${Date.now()}`;
    const roomCode = String(Math.floor(100000 + Math.random() * 900000));
    const room: ServerRoom = {
      id,
      roomCode,
      title: String(req.body?.title || 'New Royal Room').slice(0, 60),
      roomType: String(req.body?.roomType || 'Party Room').slice(0, 30),
      privacy:
        req.body?.privacy === 'Private' || req.body?.privacy === 'Friends Only'
          ? req.body.privacy
          : 'Public',
      hostId: session.userId,
      hostName: session.username,
      membersCount: 1,
      level: 1,
      vipBadge: 'VIP 1',
      chatEnabled: true,
      giftsEnabled: true,
      lockedSeats: [8, 9, 10],
      mutedUsers: [],
      bannedUsers: [],
    };
    roomsStore.set(id, room);
    res.status(201).json({ room });
  });

  app.post('/api/rooms/:id/control', requireSession, (req: AuthedRequest, res: Response) => {
    const session = req.vmSession!;
    const room = roomsStore.get(String(req.params.id));
    if (!room) {
      res.status(404).json({ error: 'Room not found' });
      return;
    }

    const action = String(req.body?.action || '');
    const check = canPerformRoomAction(session, action);
    if (!check.allowed) {
      res.status(403).json({ error: check.reason, role: session.role, action });
      return;
    }

    if (action === 'toggle_chat') room.chatEnabled = !room.chatEnabled;
    if (action === 'toggle_gifts') room.giftsEnabled = !room.giftsEnabled;
    res.json({ ok: true, action, role: session.role, room });
  });

  return app;
}

async function startServer() {
  const app = createApp();
  const port = Number(process.env.PORT || 3000);

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`VidMate LIVE server running on http://0.0.0.0:${port}`);
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  startServer().catch((err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });
}
