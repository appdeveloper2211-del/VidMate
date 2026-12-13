import 'dotenv/config';
import crypto from 'crypto';
import fs from 'fs';
import express, { Request, Response, NextFunction } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import pkg from 'agora-token';
import { toAgoraUid } from './src/utils/agoraUid';

const { RtcRole, RtcTokenBuilder } = pkg;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const DISPLAY_NAME_COOLDOWN_MS = 14 * 24 * 60 * 60 * 1000;
export const HANDLE_COOLDOWN_MS = 30 * 24 * 60 * 60 * 1000;
export const TEST_ACCOUNT_EMAIL = 'appdeveloper2211@gmail.com';
export const TEST_ACCOUNT_COINS = 5_000_000;

export type SystemRole = 'HOST' | 'CO_HOST' | 'MODERATOR' | 'PARTICIPANT' | 'VIEWER' | 'GUEST';

export interface CoHostGrants {
  canManageMics: boolean;
  canManageGuests: boolean;
  canManageSeats: boolean;
  canModerateChat: boolean;
  canEditTitle: boolean;
}

export interface SessionRecord {
  token: string;
  userId: string;
  username: string;
  avatar: string;
  email?: string;
  role: SystemRole;
  coHostGrants: CoHostGrants;
  guestApproved: boolean;
  authSource: 'session' | 'firebase' | 'sandbox';
  isTestSandbox?: boolean;
}

export interface ServerLiveStream {
  id: string;
  hostId: string;
  hostName: string;
  hostAvatar: string;
  channelName: string;
  category: 'Following' | 'Popular';
  title: string;
  coverTheme: string;
  viewers: number;
  viewerIds: string[];
  likes: number;
  level: number;
  vipLevel: number;
  isLive: boolean;
  hostCamOn: boolean;
  hostMicOn: boolean;
  cameraFacing: 'user' | 'environment';
  guestRequests: { userId: string; username: string; avatar?: string }[];
  approvedGuests: { userId: string; username: string; avatar?: string; muted: boolean; camOn: boolean }[];
  mutedUsers: string[];
  blockedUsers: string[];
  comments: Array<{ id: string; user: string; text: string; badge?: string; isGift?: boolean; giftCombo?: number }>;
  viewerHeartbeats?: Record<string, number>;
  hostLastHeartbeatAt?: number;
}

export interface ServerRoomMember {
  id: string;
  name: string;
  avatar: string;
  level: number;
  vipLevel: number;
  role: 'host' | 'co-host' | 'admin' | 'moderator' | 'participant' | 'viewer';
  muted: boolean;
  banned?: boolean;
  seatNumber?: number;
  grants?: Partial<CoHostGrants>;
}

export interface ServerRoomSeat {
  seatNumber: number;
  roleLabel?: 'Host' | 'Co-Host' | 'Admin';
  occupantId?: string;
  occupantName?: string;
  occupantAvatar?: string;
  occupantLevel?: number;
  vipLevel?: number;
  muted: boolean;
  micLocked: boolean;
  speakingPermitted: boolean;
  locked: boolean;
  minLevel: number;
  vipOnly: boolean;
}

export interface ServerLudoPlayer {
  color: 'red' | 'green' | 'yellow' | 'blue';
  name: string;
  uid?: string;
  tokens: Array<{ id: number; progress: number }>;
}

export interface ServerLudoState {
  active: boolean;
  status: 'waiting' | 'playing' | 'finished';
  currentTurnIndex: number;
  diceValue: number | null;
  rolledThisTurn: boolean;
  winner?: string;
  lastEvent?: string;
  players: ServerLudoPlayer[];
}

export interface ServerRoom {
  id: string;
  roomCode: string;
  channelName: string;
  title: string;
  roomType: string;
  category: 'Popular' | 'Party' | 'Chat' | 'Music' | 'Gaming';
  privacy: 'Public' | 'Private' | 'Friends Only';
  hostId: string;
  hostName: string;
  hostAvatar: string;
  hostLevel: number;
  vipLevel: number;
  topic: string;
  announcement: string;
  backgroundTheme: 'Royal' | 'Luxury' | 'Neon' | 'Nature' | 'Galaxy';
  backgroundUrl: string;
  ludoEnabled: boolean;
  status: 'active' | 'closed';
  chatEnabled: boolean;
  giftsEnabled: boolean;
  seatRequestsEnabled: boolean;
  membersCount: number;
  members: ServerRoomMember[];
  seats: ServerRoomSeat[];
  seatRequests: Array<{ userId: string; name: string; avatar: string; level: number }>;
  messages: Array<{ id: string; user: string; badge?: string; text: string; type: 'chat' | 'gift' | 'system' | 'announcement' }>;
  lockedSeats: number[];
  mutedUsers: string[];
  bannedUsers: string[];
  ludoState: ServerLudoState;
  memberHeartbeats?: Record<string, number>;
  hostLastHeartbeatAt?: number;
}

export interface ServerUserProfile {
  id: string;
  uid: string;
  name: string;
  handle: string;
  bio: string;
  avatar: string;
  coverId: string;
  customCoverUrl?: string;
  countryCode: string;
  city: string;
  gender: string;
  birthday: string;
  vipLevel: number;
  level: number;
  followersCount: number;
  followingCount: number;
  videosCount: number;
  likesCount: number;
  visitorsCount: number;
  profilePoints: number;
  verified: boolean;
  isTestSandbox?: boolean;
  isLive?: boolean;
  inActiveRoom?: boolean;
  nameUpdatedAt?: number;
  handleUpdatedAt?: number;
  updatedAt: string;
}

export interface ServerDirectMessage {
  id: string;
  senderId: string;
  fromMe?: boolean;
  text: string;
  time: string;
  kind: 'text' | 'image' | 'video' | 'voice' | 'gift';
  mediaUrl?: string;
  durationSec?: number;
  giftName?: string;
  edited?: boolean;
  deleted?: boolean;
  replyToId?: string;
  replyToText?: string;
  replyToSender?: string;
}

export interface ServerInboxThread {
  id: string;
  participantIds: [string, string];
  lastMessage: string;
  time: string;
  unreadBy: Record<string, number>;
  messages: ServerDirectMessage[];
}

export interface AuditEntry {
  id: string;
  userId: string;
  role: SystemRole;
  action: string;
  resourceId: string;
  allowed: boolean;
  reason?: string;
  timestamp: string;
}

// Initialize Firebase Admin safely
let firebaseAdminReady = false;
try {
  if (!getApps().length) {
    const projectId = process.env.FIREBASE_PROJECT_ID || 'gen-lang-client-0373679490';
    const rawSa = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
    if (rawSa && rawSa.trim().startsWith('{')) {
      initializeApp({
        credential: cert(JSON.parse(rawSa)),
        projectId,
      });
    } else {
      initializeApp({ projectId });
    }
  }
  firebaseAdminReady = true;
} catch {
  firebaseAdminReady = false;
}

const SESSION_SECRET =
  process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

const DEFAULT_SVG_AVATAR =
  "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 128 128'><rect width='128' height='128' rx='64' fill='%23210409'/><circle cx='64' cy='48' r='22' fill='%23F5B82E'/><path d='M26 112c6-22 22-34 38-34s32 12 38 34' fill='%23E50914'/></svg>";

function recordAuditFactory(auditLogs: AuditEntry[]) {
  return (entry: Omit<AuditEntry, 'id' | 'timestamp'>) => {
    auditLogs.unshift({
      ...entry,
      id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: new Date().toISOString(),
    });
    if (auditLogs.length > 300) auditLogs.length = 300;
  };
}

function signToken(payload: string): string {
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('hex')
    .slice(0, 16);
  return `${payload}.${sig}`;
}

function toNumericUid(userId: string): number {
  return toAgoraUid(userId);
}

function createInitialLudoState(hostName: string, hostId: string): ServerLudoState {
  const colors: Array<'red' | 'green' | 'yellow' | 'blue'> = ['red', 'green', 'yellow', 'blue'];
  return {
    active: false,
    status: 'waiting',
    currentTurnIndex: 0,
    diceValue: null,
    rolledThisTurn: false,
    lastEvent: 'Waiting for host to start Ludo match',
    players: colors.map((color, idx) => ({
      color,
      name: idx === 0 ? hostName : `Seat ${idx + 1}`,
      uid: idx === 0 ? hostId : undefined,
      tokens: [0, 1, 2, 3].map((id) => ({ id, progress: -1 })),
    })),
  };
}

function buildInitialSeats(host: {
  id: string;
  name: string;
  avatar: string;
  level: number;
  vipLevel: number;
}): ServerRoomSeat[] {
  const seats: ServerRoomSeat[] = [
    {
      seatNumber: 1,
      roleLabel: 'Host',
      occupantId: host.id,
      occupantName: host.name,
      occupantAvatar: host.avatar || DEFAULT_SVG_AVATAR,
      occupantLevel: host.level,
      vipLevel: host.vipLevel,
      muted: false,
      micLocked: false,
      speakingPermitted: true,
      locked: false,
      minLevel: 0,
      vipOnly: false,
    },
  ];
  for (let i = 2; i <= 11; i++) {
    seats.push({
      seatNumber: i,
      muted: false,
      micLocked: false,
      speakingPermitted: true,
      locked: false,
      minLevel: 0,
      vipOnly: false,
    });
  }
  return seats;
}

const giftCatalog = [
  { id: 'g-rose', name: 'Rose', price: 10 },
  { id: 'g-heart', name: 'Crystal Heart', price: 1299 },
  { id: 'g-box', name: 'Mystery Box', price: 1299 },
  { id: 'g-car', name: 'Sports Car', price: 2999 },
  { id: 'g-lion', name: 'Golden Lion', price: 2999 },
  { id: 'g-castle', name: 'Magic Castle', price: 9999 },
  { id: 'g-wings', name: 'Angel Wings', price: 18888 },
];

interface AuthedRequest extends Request {
  vmSession?: SessionRecord;
}

export interface CreateAppOptions {
  verifyFirebaseToken?: (
    idToken: string
  ) => Promise<{ uid: string; email?: string; name?: string; picture?: string }>;
  persistencePath?: string | null;
}

export interface ServerGameRound {
  id: string;
  gameId: 'dice' | 'wheel' | 'treasure';
  gameName: string;
  bet: number;
  multiplier: number;
  payout: number;
  net: number;
  won: boolean;
  summary: string;
  dice?: [number, number];
  segmentLabel?: string;
  pickedIndex?: number;
  revealedMultipliers?: number[];
  coinsAfter: number;
  time: string;
}

export function createApp(options: CreateAppOptions = {}) {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '15mb' }));

  // Baseline security headers (safe for Firebase Auth popups and local camera/mic permissions)
  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(self), microphone=(self)');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
    next();
  });

  // Lightweight sliding-window rate limiter on mutating /api/* routes (240 req/min per IP)
  const rateBuckets = new Map<string, { count: number; resetAt: number }>();
  app.use('/api', (req: Request, res: Response, next: NextFunction) => {
    if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') {
      next();
      return;
    }
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const now = Date.now();
    const bucket = rateBuckets.get(ip);
    if (!bucket || now >= bucket.resetAt) {
      rateBuckets.set(ip, { count: 1, resetAt: now + 60_000 });
      next();
      return;
    }
    bucket.count += 1;
    if (bucket.count > 240) {
      res.status(429).json({ error: 'Too many requests, please wait a moment and try again.' });
      return;
    }
    next();
  });

  const verifyIdTokenFn =
    options.verifyFirebaseToken ||
    (async (idToken: string) => {
      const decoded = await getAuth().verifyIdToken(idToken);
      return {
        uid: decoded.uid,
        email: typeof decoded.email === 'string' ? decoded.email : undefined,
        name: typeof decoded.name === 'string' ? decoded.name : undefined,
        picture: typeof decoded.picture === 'string' ? decoded.picture : undefined,
      };
    });

  // Runtime stores backed by optional durable atomic disk persistence
  const persistencePath = options.persistencePath ?? null;
  const sessions = new Map<string, SessionRecord>();
  const auditLogs: AuditEntry[] = [];
  const recordAudit = recordAuditFactory(auditLogs);
  const liveStreams = new Map<string, ServerLiveStream>();
  const roomsStore = new Map<string, ServerRoom>();
  const endedStreamIds = new Set<string>();
  const closedRoomIds = new Set<string>();
  const serverProfiles = new Map<string, ServerUserProfile>();
  const reservedHandles = new Map<string, string>(); // lowercase handle -> userId
  const followEdges = new Map<string, Set<string>>(); // followerId -> Set<targetId>
  const followersIndex = new Map<string, Set<string>>(); // targetId -> Set<followerId>
  const serverWallets = new Map<
    string,
    {
      coins: number;
      testCoinsGranted?: boolean;
      transactions: Array<{ id: string; title: string; amount: number; type: string; time: string }>;
    }
  >();
  const gameHistoryStore = new Map<string, ServerGameRound[]>();
  const inboxThreads = new Map<string, ServerInboxThread>();
  const voiceBlobs = new Map<string, { buffer: Buffer; mimeType: string; senderId: string }>();
  const profileMediaBlobs = new Map<string, { buffer: Buffer; mimeType: string; ownerId: string }>();
  const mediaDir = persistencePath ? path.join(path.dirname(persistencePath), 'media') : null;
  const sandboxProfiles = new Map<string, ServerUserProfile>([
    [
      'test_host_01',
      {
        id: 'test_host_01',
        uid: 'test_host_01',
        name: 'Test Host Alpha',
        handle: '@test_arena_host',
        bio: 'Dedicated Sandbox Host ID for audio room, camera & mic testing.',
        avatar: DEFAULT_SVG_AVATAR,
        coverId: 'royal-red-gold',
        countryCode: 'US',
        city: 'Sandbox Studio',
        gender: 'Not set',
        birthday: 'Not set',
        vipLevel: 3,
        level: 15,
        followersCount: 12,
        followingCount: 4,
        videosCount: 1,
        likesCount: 45,
        visitorsCount: 28,
        profilePoints: 300,
        verified: true,
        isTestSandbox: true,
        updatedAt: new Date().toISOString(),
      },
    ],
    [
      'test_cohost_02',
      {
        id: 'test_cohost_02',
        uid: 'test_cohost_02',
        name: 'Test CoHost Nova',
        handle: '@test_nova_cohost',
        bio: 'Dedicated Sandbox Co-Host ID for mic moderation and guest stage testing.',
        avatar: DEFAULT_SVG_AVATAR,
        coverId: 'royal-violet-purple',
        countryCode: 'AE',
        city: 'Sandbox Lab',
        gender: 'Not set',
        birthday: 'Not set',
        vipLevel: 2,
        level: 10,
        followersCount: 8,
        followingCount: 6,
        videosCount: 0,
        likesCount: 18,
        visitorsCount: 14,
        profilePoints: 180,
        verified: true,
        isTestSandbox: true,
        updatedAt: new Date().toISOString(),
      },
    ],
    [
      'test_speaker_03',
      {
        id: 'test_speaker_03',
        uid: 'test_speaker_03',
        name: 'Test Speaker Pulse',
        handle: '@test_pulse_speaker',
        bio: 'Dedicated Sandbox Speaker ID for active speaker ring and mic mute testing.',
        avatar: DEFAULT_SVG_AVATAR,
        coverId: 'black-golden-luxury',
        countryCode: 'PK',
        city: 'Sandbox Stage',
        gender: 'Not set',
        birthday: 'Not set',
        vipLevel: 1,
        level: 6,
        followersCount: 5,
        followingCount: 3,
        videosCount: 0,
        likesCount: 10,
        visitorsCount: 9,
        profilePoints: 120,
        verified: false,
        isTestSandbox: true,
        updatedAt: new Date().toISOString(),
      },
    ],
    [
      'test_viewer_04',
      {
        id: 'test_viewer_04',
        uid: 'test_viewer_04',
        name: 'Test Viewer Echo',
        handle: '@test_echo_viewer',
        bio: 'Dedicated Sandbox Viewer ID for permission & room audio isolation testing.',
        avatar: DEFAULT_SVG_AVATAR,
        coverId: 'metallic-silver-red',
        countryCode: 'UK',
        city: 'Sandbox Room',
        gender: 'Not set',
        birthday: 'Not set',
        vipLevel: 0,
        level: 2,
        followersCount: 2,
        followingCount: 5,
        videosCount: 0,
        likesCount: 3,
        visitorsCount: 4,
        profilePoints: 40,
        verified: false,
        isTestSandbox: true,
        updatedAt: new Date().toISOString(),
      },
    ],
  ]);
  const sandboxWallets = new Map<
    string,
    {
      coins: number;
      testCoinsGranted: boolean;
      transactions: Array<{ id: string; title: string; amount: number; type: string; time: string }>;
    }
  >([
    ['test_host_01', { coins: 25000, testCoinsGranted: false, transactions: [{ id: 'tx-sb-1', title: 'Sandbox Test Coins', amount: 25000, type: 'earn', time: 'Sandbox' }] }],
    ['test_cohost_02', { coins: 15000, testCoinsGranted: false, transactions: [{ id: 'tx-sb-2', title: 'Sandbox Test Coins', amount: 15000, type: 'earn', time: 'Sandbox' }] }],
    ['test_speaker_03', { coins: 10000, testCoinsGranted: false, transactions: [{ id: 'tx-sb-3', title: 'Sandbox Test Coins', amount: 10000, type: 'earn', time: 'Sandbox' }] }],
    ['test_viewer_04', { coins: 5000, testCoinsGranted: false, transactions: [{ id: 'tx-sb-4', title: 'Sandbox Test Coins', amount: 5000, type: 'earn', time: 'Sandbox' }] }],
  ]);
  const serverNotifications = new Map<
    string,
    Array<{ id: string; type: string; actor: string; text: string; unread: boolean; time: string }>
  >();
  const serverVideos = new Map<
    string,
    {
      id: string;
      authorId: string;
      handle: string;
      displayName: string;
      avatar: string;
      poster: string;
      videoUrl?: string;
      caption: string;
      hashtags: string;
      category: 'Following' | 'For You' | 'Trending';
      likes: number;
      soundName: string;
      createdAt: string;
    }
  >();

  // ==========================================
  // DURABLE ATOMIC PERSISTENCE & REAL-TIME SSE
  // ==========================================
  let persistTimer: NodeJS.Timeout | null = null;
  const sseClients = new Set<Response>();

  function loadPersistedState() {
    if (!persistencePath) return;
    try {
      if (!fs.existsSync(persistencePath)) return;
      const raw = fs.readFileSync(persistencePath, 'utf8');
      if (!raw.trim()) return;
      const parsed = JSON.parse(raw) as Record<string, any>;
      if (Array.isArray(parsed.profiles)) {
        for (const [k, v] of parsed.profiles) {
          if (k && v) serverProfiles.set(k, v);
        }
      }
      if (Array.isArray(parsed.reservedHandles)) {
        for (const [k, v] of parsed.reservedHandles) {
          if (k && v) reservedHandles.set(k, v);
        }
      }
      if (Array.isArray(parsed.followEdges)) {
        for (const [k, arr] of parsed.followEdges) {
          if (k && Array.isArray(arr)) followEdges.set(k, new Set(arr));
        }
      }
      if (Array.isArray(parsed.followersIndex)) {
        for (const [k, arr] of parsed.followersIndex) {
          if (k && Array.isArray(arr)) followersIndex.set(k, new Set(arr));
        }
      }
      if (Array.isArray(parsed.wallets)) {
        for (const [k, v] of parsed.wallets) {
          if (k && v) serverWallets.set(k, v);
        }
      }
      if (Array.isArray(parsed.gameHistory)) {
        for (const [k, v] of parsed.gameHistory) {
          if (k && Array.isArray(v)) gameHistoryStore.set(k, v);
        }
      }
      if (Array.isArray(parsed.inboxThreads)) {
        for (const [k, v] of parsed.inboxThreads) {
          if (k && v) inboxThreads.set(k, v);
        }
      }
      if (Array.isArray(parsed.notifications)) {
        for (const [k, v] of parsed.notifications) {
          if (k && Array.isArray(v)) serverNotifications.set(k, v);
        }
      }
      if (Array.isArray(parsed.videos)) {
        for (const [k, v] of parsed.videos) {
          if (k && v) serverVideos.set(k, v);
        }
      }
      if (Array.isArray(parsed.liveStreams)) {
        const now = Date.now();
        for (const [k, v] of parsed.liveStreams) {
          if (k && v && v.isLive) {
            const hb = typeof v.hostLastHeartbeatAt === 'number' ? v.hostLastHeartbeatAt : 0;
            if (!String(k).startsWith('live_sandbox_') && now - hb > 45_000) {
              endedStreamIds.add(String(k));
            } else {
              v.hostLastHeartbeatAt = hb || now;
              liveStreams.set(k, v);
            }
          }
        }
      }
      if (Array.isArray(parsed.rooms)) {
        const now = Date.now();
        for (const [k, v] of parsed.rooms) {
          if (k && v && v.status === 'active') {
            const hb = typeof v.hostLastHeartbeatAt === 'number' ? v.hostLastHeartbeatAt : 0;
            if (!String(k).startsWith('room_sandbox_') && now - hb > 45_000) {
              closedRoomIds.add(String(k));
            } else {
              v.hostLastHeartbeatAt = hb || now;
              roomsStore.set(k, v);
            }
          }
        }
      }
      if (Array.isArray(parsed.endedStreamIds)) {
        for (const id of parsed.endedStreamIds) {
          if (typeof id === 'string' && id) endedStreamIds.add(id);
        }
      }
      if (Array.isArray(parsed.closedRoomIds)) {
        for (const id of parsed.closedRoomIds) {
          if (typeof id === 'string' && id) closedRoomIds.add(id);
        }
      }
      if (Array.isArray(parsed.sessions)) {
        for (const [k, v] of parsed.sessions) {
          if (k && v) sessions.set(k, v);
        }
      }
    } catch (err) {
      console.error('Failed to load persisted store:', err);
    }
  }

  function flushPersistedStateNow() {
    if (!persistencePath) return;
    if (persistTimer) {
      clearTimeout(persistTimer);
      persistTimer = null;
    }
    try {
      const dir = path.dirname(persistencePath);
      fs.mkdirSync(dir, { recursive: true });
      const payload = JSON.stringify({
        profiles: Array.from(serverProfiles.entries()),
        reservedHandles: Array.from(reservedHandles.entries()),
        followEdges: Array.from(followEdges.entries()).map(([k, s]) => [k, Array.from(s)]),
        followersIndex: Array.from(followersIndex.entries()).map(([k, s]) => [k, Array.from(s)]),
        wallets: Array.from(serverWallets.entries()),
        gameHistory: Array.from(gameHistoryStore.entries()),
        inboxThreads: Array.from(inboxThreads.entries()),
        notifications: Array.from(serverNotifications.entries()),
        videos: Array.from(serverVideos.entries()),
        liveStreams: Array.from(liveStreams.entries()).filter(([, s]) => s.isLive),
        rooms: Array.from(roomsStore.entries()).filter(([, r]) => r.status === 'active'),
        endedStreamIds: Array.from(endedStreamIds).slice(-500),
        closedRoomIds: Array.from(closedRoomIds).slice(-500),
        sessions: Array.from(sessions.entries()).slice(-500),
      });
      const tmpPath = `${persistencePath}.${process.pid}.tmp`;
      fs.writeFileSync(tmpPath, payload, 'utf8');
      fs.renameSync(tmpPath, persistencePath);
    } catch (err) {
      console.error('Failed to persist store:', err);
    }
  }

  function schedulePersist(immediate = false) {
    if (!persistencePath) return;
    if (immediate) {
      flushPersistedStateNow();
      return;
    }
    if (persistTimer) return;
    persistTimer = setTimeout(() => {
      persistTimer = null;
      flushPersistedStateNow();
    }, 120);
    persistTimer.unref();
  }

  function broadcastRealtimeEvent(eventType: string, data: Record<string, unknown> = {}) {
    if (sseClients.size === 0) return;
    const msg = `event: ${eventType}\ndata: ${JSON.stringify(data)}\n\n`;
    sseClients.forEach((clientRes) => {
      try {
        clientRes.write(msg);
      } catch {
        sseClients.delete(clientRes);
      }
    });
  }

  loadPersistedState();

  function getOrCreateProfile(userId: string, usernameFallback?: string, avatarFallback?: string): ServerUserProfile {
    const sb = sandboxProfiles.get(userId);
    if (sb) return sb;
    let profile = serverProfiles.get(userId);
    const cleanFallbackName =
      usernameFallback && usernameFallback.trim() && usernameFallback.trim() !== 'VidMate User'
        ? usernameFallback.trim().slice(0, 50)
        : '';
    const cleanFallbackAvatar =
      avatarFallback && avatarFallback.trim() && avatarFallback !== DEFAULT_SVG_AVATAR
        ? avatarFallback.trim().slice(0, 500)
        : '';

    if (!profile) {
      const cleanName = cleanFallbackName || 'VidMate User';
      const baseHandle = `@${cleanName.replace(/[^a-zA-Z0-9_]/g, '').toLowerCase() || 'user'}_${userId.slice(-4)}`;
      profile = {
        id: userId,
        uid: userId,
        name: cleanName,
        handle: baseHandle,
        bio: '',
        avatar: cleanFallbackAvatar || DEFAULT_SVG_AVATAR,
        coverId: 'royal-red-gold',
        countryCode: 'US',
        city: '',
        gender: 'Not set',
        birthday: 'Not set',
        vipLevel: 0,
        level: 0,
        followersCount: 0,
        followingCount: 0,
        videosCount: 0,
        likesCount: 0,
        visitorsCount: 0,
        profilePoints: 0,
        verified: false,
        isTestSandbox: false,
        updatedAt: new Date().toISOString(),
      };
      serverProfiles.set(userId, profile);
      reservedHandles.set(baseHandle.toLowerCase(), userId);
      schedulePersist();
    } else {
      let updated = false;
      if (cleanFallbackName && (!profile.name || profile.name === 'VidMate User')) {
        profile.name = cleanFallbackName;
        updated = true;
      }
      if (cleanFallbackAvatar && (!profile.avatar || profile.avatar === DEFAULT_SVG_AVATAR)) {
        profile.avatar = cleanFallbackAvatar;
        updated = true;
      }
      if (updated) {
        profile.updatedAt = new Date().toISOString();
        schedulePersist();
      }
    }
    return profile;
  }

  function enrichStream(stream: ServerLiveStream): ServerLiveStream {
    const hostProf = serverProfiles.get(stream.hostId) || sandboxProfiles.get(stream.hostId);
    const { viewerHeartbeats: _vh, hostLastHeartbeatAt: _hb, ...publicFields } = stream;
    return {
      ...publicFields,
      hostName: hostProf?.name || stream.hostName,
      hostAvatar: hostProf?.avatar || stream.hostAvatar || DEFAULT_SVG_AVATAR,
      level: hostProf?.level ?? stream.level,
      vipLevel: hostProf?.vipLevel ?? stream.vipLevel,
      approvedGuests: stream.approvedGuests.map((g) => {
        const gp = serverProfiles.get(g.userId) || sandboxProfiles.get(g.userId);
        return {
          ...g,
          username: gp?.name || g.username,
          avatar: gp?.avatar || g.avatar || DEFAULT_SVG_AVATAR,
        };
      }),
    };
  }

  function enrichRoom(room: ServerRoom): ServerRoom {
    const hostProf = serverProfiles.get(room.hostId) || sandboxProfiles.get(room.hostId);
    const { memberHeartbeats: _mh, hostLastHeartbeatAt: _hb, ...publicFields } = room;
    return {
      ...publicFields,
      hostName: hostProf?.name || room.hostName,
      hostAvatar: hostProf?.avatar || room.hostAvatar || DEFAULT_SVG_AVATAR,
      hostLevel: hostProf?.level ?? room.hostLevel,
      vipLevel: hostProf?.vipLevel ?? room.vipLevel,
      members: room.members.map((m) => {
        const mp = serverProfiles.get(m.id) || sandboxProfiles.get(m.id);
        return {
          ...m,
          name: mp?.name || m.name,
          avatar: mp?.avatar || m.avatar || DEFAULT_SVG_AVATAR,
        };
      }),
      seats: room.seats.map((s) => {
        if (!s.occupantId) return s;
        const sp = serverProfiles.get(s.occupantId) || sandboxProfiles.get(s.occupantId);
        return {
          ...s,
          occupantName: sp?.name || s.occupantName,
          occupantAvatar: sp?.avatar || s.occupantAvatar || DEFAULT_SVG_AVATAR,
        };
      }),
    };
  }

  const VIEWER_STALE_MS = 60_000;
  const HOST_STALE_MS = 45_000;

  function pruneStaleStreamsAndRooms(now = Date.now()): boolean {
    let changed = false;

    liveStreams.forEach((stream) => {
      if (!stream.isLive) return;
      if (
        !stream.id.startsWith('live_sandbox_') &&
        stream.hostLastHeartbeatAt &&
        now - stream.hostLastHeartbeatAt > HOST_STALE_MS
      ) {
        stream.isLive = false;
        endedStreamIds.add(stream.id);
        stream.approvedGuests = [];
        stream.guestRequests = [];
        changed = true;
        broadcastRealtimeEvent('stream_updated', { streamId: stream.id, isLive: false });
        return;
      }
      if (stream.viewerHeartbeats) {
        const prevCount = stream.viewerIds.length;
        stream.viewerIds = stream.viewerIds.filter((vid) => {
          if (vid === stream.hostId) return true;
          const lastSeen = stream.viewerHeartbeats?.[vid];
          if (!lastSeen) return true;
          return now - lastSeen <= VIEWER_STALE_MS;
        });
        if (stream.viewerIds.length !== prevCount) {
          Object.keys(stream.viewerHeartbeats).forEach((vid) => {
            if (!stream.viewerIds.includes(vid)) {
              delete stream.viewerHeartbeats![vid];
            }
          });
          stream.approvedGuests = stream.approvedGuests.filter((g) => stream.viewerIds.includes(g.userId));
          stream.guestRequests = stream.guestRequests.filter((r) => stream.viewerIds.includes(r.userId));
          stream.viewers = Math.max(1, stream.viewerIds.length);
          changed = true;
          broadcastRealtimeEvent('stream_updated', { streamId: stream.id, isLive: stream.isLive });
        }
      }
    });

    roomsStore.forEach((room) => {
      if (room.status !== 'active') return;
      if (
        !room.id.startsWith('room_sandbox_') &&
        room.hostLastHeartbeatAt &&
        now - room.hostLastHeartbeatAt > HOST_STALE_MS
      ) {
        room.status = 'closed';
        closedRoomIds.add(room.id);
        room.membersCount = 0;
        changed = true;
        broadcastRealtimeEvent('room_updated', { roomId: room.id, status: 'closed' });
        return;
      }
      if (room.memberHeartbeats) {
        const prevLen = room.members.length;
        const keptMembers = room.members.filter((m) => {
          if (m.id === room.hostId) return true;
          const lastSeen = room.memberHeartbeats?.[m.id];
          if (!lastSeen) return true;
          return now - lastSeen <= VIEWER_STALE_MS;
        });
        if (keptMembers.length !== prevLen) {
          const keptIds = new Set(keptMembers.map((m) => m.id));
          room.members = keptMembers;
          room.seats = room.seats.map((s) =>
            s.occupantId && !keptIds.has(s.occupantId)
              ? { ...s, occupantId: undefined, occupantName: undefined, occupantAvatar: undefined, occupantLevel: undefined, vipLevel: undefined, muted: false }
              : s
          );
          room.seatRequests = room.seatRequests.filter((r) => keptIds.has(r.userId));
          room.membersCount = Math.max(0, room.members.length);
          Object.keys(room.memberHeartbeats).forEach((mid) => {
            if (!keptIds.has(mid)) delete room.memberHeartbeats![mid];
          });
          changed = true;
          broadcastRealtimeEvent('room_updated', { roomId: room.id, status: room.status });
        }
      }
    });

    if (changed) {
      broadcastRealtimeEvent('streams_updated', {});
      broadcastRealtimeEvent('rooms_updated', {});
      schedulePersist();
    }
    return changed;
  }

  const pruneSweepInterval = setInterval(() => {
    pruneStaleStreamsAndRooms();
  }, 20_000);
  pruneSweepInterval.unref();

  function getOrCreateWallet(userId: string) {
    const sbWallet = sandboxWallets.get(userId);
    if (sbWallet) {
      return sbWallet;
    }
    let w = serverWallets.get(userId);
    if (!w) {
      w = { coins: 0, testCoinsGranted: false, transactions: [] };
      serverWallets.set(userId, w);
    }
    return w;
  }

  function ensureTestAccountCoins(userId: string, verifiedEmail?: string) {
    if (sandboxWallets.has(userId)) {
      return sandboxWallets.get(userId)!;
    }
    const w = getOrCreateWallet(userId);
    if (
      verifiedEmail &&
      verifiedEmail.toLowerCase() === TEST_ACCOUNT_EMAIL &&
      !w.testCoinsGranted
    ) {
      w.coins = TEST_ACCOUNT_COINS;
      w.testCoinsGranted = true;
      w.transactions.unshift({
        id: `tx-test-${Date.now()}`,
        title: 'Test Account Grant (5,000,000 Coins)',
        amount: TEST_ACCOUNT_COINS,
        type: 'earn',
        time: 'Just now',
      });
    }
    return w;
  }

  function canPerformLiveAction(
    session: SessionRecord,
    stream: ServerLiveStream,
    action: string
  ): { allowed: boolean; reason?: string } {
    const viewerActions = new Set(['follow', 'comment', 'gift', 'request_guest', 'leave']);
    if (viewerActions.has(action)) {
      if (stream.blockedUsers.includes(session.userId)) {
        return { allowed: false, reason: 'You are blocked from this livestream' };
      }
      return { allowed: true };
    }

    if (session.role === 'HOST') {
      if (stream.hostId !== session.userId && action !== 'start_own_live') {
        return { allowed: false, reason: 'Forbidden: Hosts can only control their own livestream' };
      }
      return { allowed: true };
    }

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
      return { allowed: false, reason: `Forbidden: Co-Host lacks explicit grant for "${action}"` };
    }

    if (session.role === 'MODERATOR') {
      const modAllowed = new Set(['mute_viewer', 'block_viewer', 'remove_viewer', 'delete_comment']);
      if (modAllowed.has(action)) return { allowed: true };
      return { allowed: false, reason: `Forbidden: Moderators cannot perform "${action}"` };
    }

    if (session.role === 'GUEST') {
      const isApproved =
        session.guestApproved || stream.approvedGuests.some((g) => g.userId === session.userId);
      if (
        (action === 'guest_camera' ||
          action === 'guest_mic' ||
          action === 'guest_flip_camera' ||
          action === 'leave_guest') &&
        isApproved
      ) {
        return { allowed: true };
      }
      return {
        allowed: false,
        reason: isApproved
          ? `Forbidden: Guests cannot perform "${action}"`
          : 'Forbidden: Guest camera/mic requires Host approval first',
      };
    }

    return {
      allowed: false,
      reason: `Forbidden: Viewer role cannot perform Host/Moderator action "${action}"`,
    };
  }

  function canPerformRoomAction(
    session: SessionRecord,
    room: ServerRoom,
    action: string
  ): { allowed: boolean; reason?: string } {
    const viewerAllowed = new Set(['join', 'chat', 'gift', 'request_seat', 'leave']);
    if (viewerAllowed.has(action)) {
      if (room.bannedUsers.includes(session.userId)) {
        return { allowed: false, reason: 'Forbidden: You are banned from this room' };
      }
      return { allowed: true };
    }

    const memberRecord = room.members.find((m) => m.id === session.userId);
    const effectiveRole =
      room.hostId === session.userId
        ? 'host'
        : memberRecord?.role ||
          (session.role === 'CO_HOST'
            ? 'co-host'
            : session.role === 'MODERATOR'
              ? 'moderator'
              : session.role === 'PARTICIPANT'
                ? 'participant'
                : 'viewer');

    if (effectiveRole === 'host') {
      if (room.hostId !== session.userId) {
        return { allowed: false, reason: 'Forbidden: Only the room host owner can manage this room' };
      }
      return { allowed: true };
    }

    if (effectiveRole === 'participant') {
      if (action === 'own_mic' || action === 'leave_seat' || action === 'ludo_action') {
        const isSeated = room.seats.some((s) => s.occupantId === session.userId);
        if (isSeated || action !== 'own_mic' || session.guestApproved) {
          return { allowed: true };
        }
      }
      return {
        allowed: false,
        reason: `Forbidden: Participant cannot perform Host action "${action}"`,
      };
    }

    if (effectiveRole === 'co-host') {
      const grants = memberRecord?.grants || session.coHostGrants;
      if ((action === 'mute_mic' || action === 'mute_participant' || action === 'own_mic') && grants.canManageMics) {
        return { allowed: true };
      }
      if ((action === 'accept_seat' || action === 'reject_seat' || action === 'remove_from_seat' || action === 'lock_seat' || action === 'unlock_seat') && (grants.canManageSeats || grants.canManageGuests)) {
        return { allowed: true };
      }
      if ((action === 'moderate' || action === 'toggle_chat') && grants.canModerateChat) {
        return { allowed: true };
      }
      return { allowed: false, reason: `Forbidden: Co-Host lacks grant for "${action}"` };
    }

    if (effectiveRole === 'moderator') {
      if (action === 'moderate' || action === 'mute_participant' || action === 'mute_mic') return { allowed: true };
      return { allowed: false, reason: `Forbidden: Moderator cannot perform "${action}"` };
    }

    return {
      allowed: false,
      reason: `Forbidden: ${effectiveRole.toUpperCase()} cannot perform Room Host action "${action}"`,
    };
  }

  async function requireSession(req: AuthedRequest, res: Response, next: NextFunction) {
    const authHeader = req.headers.authorization || '';
    const bearerToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    const bodyToken =
      !bearerToken &&
      (req.path.endsWith('/leave') || req.path.endsWith('/heartbeat')) &&
      typeof req.body?.token === 'string'
        ? req.body.token.trim()
        : '';
    const token = bearerToken || bodyToken;
    if (!token) {
      res.status(401).json({ error: 'Unauthorized: Bearer token required' });
      return;
    }

    const record = sessions.get(token);
    if (record) {
      req.vmSession = record;
      next();
      return;
    }

    if ((firebaseAdminReady || Boolean(options.verifyFirebaseToken)) && token.split('.').length === 3) {
      try {
        const decoded = await verifyIdTokenFn(token);
        req.vmSession = {
          token,
          userId: decoded.uid,
          username: String(decoded.name || decoded.email || 'VidMate User'),
          avatar: String(decoded.picture || DEFAULT_SVG_AVATAR),
          email: decoded.email,
          role: 'VIEWER',
          coHostGrants: {
            canManageMics: false,
            canManageGuests: false,
            canManageSeats: false,
            canModerateChat: false,
            canEditTitle: false,
          },
          guestApproved: false,
          authSource: 'firebase',
        };
        getOrCreateProfile(req.vmSession.userId, req.vmSession.username, req.vmSession.avatar);
        ensureTestAccountCoins(req.vmSession.userId, decoded.email);
        next();
        return;
      } catch {
        // Invalid Firebase token
      }
    }

    res.status(401).json({ error: 'Unauthorized: valid session or Firebase ID token required' });
  }

  // CORS (supports Web, Vercel frontend, AI Studio preview, Capacitor localhost, and configured domains)
  const normalizeOrigin = (value?: string | null): string =>
    typeof value === 'string' ? value.trim().replace(/\/+$/, '') : '';

  const allowedList = [
    normalizeOrigin(process.env.APP_URL),
    process.env.RAILWAY_PUBLIC_DOMAIN ? normalizeOrigin(`https://${process.env.RAILWAY_PUBLIC_DOMAIN}`) : '',
    'https://vidmate-mauve.vercel.app',
    'https://localhost',
    'capacitor://localhost',
    ...(process.env.ALLOWED_ORIGINS || '').split(',').map((s) => normalizeOrigin(s)),
  ].filter(Boolean);

  app.use((req: Request, res: Response, next: NextFunction) => {
    const rawOrigin = req.headers.origin;
    const origin = normalizeOrigin(rawOrigin);
    const isProd = process.env.NODE_ENV === 'production';
    const isLocalOrigin = Boolean(
      origin &&
        (origin.startsWith('http://localhost') ||
          origin.startsWith('https://localhost') ||
          origin.startsWith('http://127.0.0.1') ||
          origin === 'capacitor://localhost')
    );
    const isVidmateVercelOrigin = Boolean(
      origin && /^https:\/\/vidmate(?:-[a-z0-9-]+)?\.vercel\.app$/i.test(origin)
    );
    const isAiStudioOrigin = Boolean(
      origin && /^https:\/\/ais-(?:dev|pre)-[a-z0-9-]+(?:\.[a-z0-9-]+)*\.run\.app$/i.test(origin)
    );
    const originAllowed = Boolean(
      origin &&
        (isLocalOrigin ||
          isVidmateVercelOrigin ||
          isAiStudioOrigin ||
          allowedList.includes(origin) ||
          !isProd)
    );
    if (originAllowed && rawOrigin) {
      res.setHeader('Access-Control-Allow-Origin', rawOrigin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,DELETE,OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization');
      res.setHeader('Access-Control-Max-Age', '86400');
    }
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  // Real-time Server-Sent Events stream for cross-device live/room/profile sync
  app.get('/api/events', (req: Request, res: Response) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();
    res.write(`event: connected\ndata: ${JSON.stringify({ timestamp: Date.now() })}\n\n`);
    sseClients.add(res);

    const pingTimer = setInterval(() => {
      try {
        res.write(': ping\n\n');
      } catch {
        clearInterval(pingTimer);
        sseClients.delete(res);
      }
    }, 25_000);
    pingTimer.unref();

    req.on('close', () => {
      clearInterval(pingTimer);
      sseClients.delete(res);
    });
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      service: 'vidmate-live-api',
      timestamp: new Date().toISOString(),
      firebaseAdminReady,
      agoraConfigured: Boolean(process.env.AGORA_APP_ID && process.env.AGORA_APP_CERTIFICATE),
      capabilities: [
        'auth',
        'agora-tokens',
        'live',
        'rooms',
        'profile',
        'inbox',
        'voice',
        'videos',
        'notifications',
        'gifts',
        'wallet',
        'audit',
      ],
    });
  });

  app.post('/api/auth/session', async (req: Request, res: Response) => {
    const sandboxId = typeof req.body?.sandboxTestId === 'string' ? req.body.sandboxTestId.trim() : '';
    if (sandboxId) {
      const sbProfile = sandboxProfiles.get(sandboxId);
      if (!sbProfile) {
        res.status(404).json({ error: 'Unknown sandbox test account ID' });
        return;
      }
      const requestedRole = String(req.body?.role || 'VIEWER').toUpperCase();
      const validRoles: SystemRole[] = ['HOST', 'CO_HOST', 'MODERATOR', 'PARTICIPANT', 'VIEWER', 'GUEST'];
      const role: SystemRole = validRoles.includes(requestedRole as SystemRole)
        ? (requestedRole as SystemRole)
        : 'VIEWER';
      const coHostGrants: CoHostGrants = {
        canManageMics: Boolean(req.body?.coHostGrants?.canManageMics),
        canManageGuests: Boolean(req.body?.coHostGrants?.canManageGuests),
        canManageSeats: Boolean(req.body?.coHostGrants?.canManageSeats),
        canModerateChat: Boolean(req.body?.coHostGrants?.canModerateChat),
        canEditTitle: Boolean(req.body?.coHostGrants?.canEditTitle),
      };
      const token = signToken(`${sbProfile.id}:${Date.now()}:${crypto.randomBytes(6).toString('hex')}`);
      const record: SessionRecord = {
        token,
        userId: sbProfile.id,
        username: sbProfile.name,
        avatar: sbProfile.avatar,
        role,
        coHostGrants,
        guestApproved: Boolean(req.body?.guestApproved),
        authSource: 'sandbox',
        isTestSandbox: true,
      };
      sessions.set(token, record);
      const sbWallet = sandboxWallets.get(sbProfile.id);
      res.json({
        token,
        userId: record.userId,
        username: sbProfile.name,
        role: record.role,
        coHostGrants: record.coHostGrants,
        guestApproved: record.guestApproved,
        authSource: record.authSource,
        coins: sbWallet?.coins ?? 0,
        isTestAccount: false,
        isTestSandbox: true,
        profile: sbProfile,
      });
      return;
    }

    let rawUserId = String(req.body?.userId || `u_${crypto.randomBytes(5).toString('hex')}`).slice(0, 64);
    if (sandboxProfiles.has(rawUserId)) {
      res.status(403).json({ error: 'Forbidden: Reserved sandbox ID requires explicit sandboxTestId' });
      return;
    }
    let rawName = String(req.body?.username || 'VidMate User').slice(0, 50);
    let rawAvatar = String(req.body?.avatar || DEFAULT_SVG_AVATAR).slice(0, 500);
    let verifiedEmail: string | undefined;
    let authSource: 'session' | 'firebase' = 'session';

    const fbIdToken = typeof req.body?.firebaseIdToken === 'string' ? req.body.firebaseIdToken : '';
    if (fbIdToken && (firebaseAdminReady || Boolean(options.verifyFirebaseToken))) {
      try {
        const decoded = await verifyIdTokenFn(fbIdToken);
        rawUserId = decoded.uid;
        rawName = String(decoded.name || rawName);
        if (decoded.picture) rawAvatar = String(decoded.picture);
        if (decoded.email) verifiedEmail = decoded.email;
        authSource = 'firebase';
      } catch {
        // Ignore invalid token fallback
      }
    }

    const requestedRole = String(req.body?.role || 'VIEWER').toUpperCase();
    const validRoles: SystemRole[] = [
      'HOST',
      'CO_HOST',
      'MODERATOR',
      'PARTICIPANT',
      'VIEWER',
      'GUEST',
    ];
    const role: SystemRole = validRoles.includes(requestedRole as SystemRole)
      ? (requestedRole as SystemRole)
      : 'VIEWER';

    const coHostGrants: CoHostGrants = {
      canManageMics: Boolean(req.body?.coHostGrants?.canManageMics),
      canManageGuests: Boolean(req.body?.coHostGrants?.canManageGuests),
      canManageSeats: Boolean(req.body?.coHostGrants?.canManageSeats),
      canModerateChat: Boolean(req.body?.coHostGrants?.canModerateChat),
      canEditTitle: Boolean(req.body?.coHostGrants?.canEditTitle),
    };

    const guestApproved = Boolean(req.body?.guestApproved);
    const profile = getOrCreateProfile(rawUserId, rawName, rawAvatar);
    const token = signToken(`${rawUserId}:${Date.now()}:${crypto.randomBytes(6).toString('hex')}`);
    const record: SessionRecord = {
      token,
      userId: rawUserId,
      username: profile.name,
      avatar: profile.avatar,
      email: verifiedEmail,
      role,
      coHostGrants,
      guestApproved,
      authSource,
      isTestSandbox: false,
    };
    sessions.set(token, record);
    const wallet = ensureTestAccountCoins(rawUserId, verifiedEmail);
    schedulePersist();

    res.json({
      token,
      userId: record.userId,
      username: record.username,
      role: record.role,
      coHostGrants: record.coHostGrants,
      guestApproved: record.guestApproved,
      authSource: record.authSource,
      coins: wallet.coins,
      isTestAccount: Boolean(verifiedEmail && verifiedEmail.toLowerCase() === TEST_ACCOUNT_EMAIL),
      isTestSandbox: false,
      profile,
    });
  });

  // ==========================================
  // DEDICATED DEV / TEST SANDBOX ISOLATED ENDPOINTS
  // ==========================================
  app.get('/api/dev/sandbox', (_req: Request, res: Response) => {
    const accounts = Array.from(sandboxProfiles.values()).map((p) => ({
      profile: p,
      coins: sandboxWallets.get(p.id)?.coins ?? 0,
    }));
    res.json({
      accounts,
      note: 'Isolated Dev/Test Sandbox accounts separated strictly from real production users.',
    });
  });

  app.post('/api/dev/sandbox/seed', (_req: Request, res: Response) => {
    const hostProf = sandboxProfiles.get('test_host_01')!;
    const cohostProf = sandboxProfiles.get('test_cohost_02')!;
    const speakerProf = sandboxProfiles.get('test_speaker_03')!;

    // Create sample sandbox Party Room if not already seeded
    let sandboxRoom = Array.from(roomsStore.values()).find((r) => r.id === 'room_sandbox_party');
    if (!sandboxRoom || sandboxRoom.status !== 'active') {
      const seats = buildInitialSeats({
        id: hostProf.id,
        name: hostProf.name,
        avatar: hostProf.avatar,
        level: hostProf.level,
        vipLevel: hostProf.vipLevel,
      });
      seats[1] = {
        ...seats[1],
        roleLabel: 'Co-Host',
        occupantId: cohostProf.id,
        occupantName: cohostProf.name,
        occupantAvatar: cohostProf.avatar,
        occupantLevel: cohostProf.level,
        vipLevel: cohostProf.vipLevel,
        muted: false,
      };
      seats[3] = {
        ...seats[3],
        occupantId: speakerProf.id,
        occupantName: speakerProf.name,
        occupantAvatar: speakerProf.avatar,
        occupantLevel: speakerProf.level,
        vipLevel: speakerProf.vipLevel,
        muted: false,
      };
      sandboxRoom = {
        id: 'room_sandbox_party',
        roomCode: '990101',
        channelName: 'room_990101',
        title: '[Test Sandbox] Party Voice Arena',
        roomType: 'Party Room',
        category: 'Party',
        privacy: 'Public',
        hostId: hostProf.id,
        hostName: hostProf.name,
        hostAvatar: hostProf.avatar,
        hostLevel: hostProf.level,
        vipLevel: hostProf.vipLevel,
        topic: 'Multi-Seat Mic, Active Speaker & Isolation Test Room',
        announcement: 'Dedicated Sandbox Test Room — separate from real production rooms.',
        backgroundTheme: 'Royal',
        backgroundUrl: '',
        ludoEnabled: true,
        status: 'active',
        chatEnabled: true,
        giftsEnabled: true,
        seatRequestsEnabled: true,
        membersCount: 3,
        members: [
          {
            id: hostProf.id,
            name: hostProf.name,
            avatar: hostProf.avatar,
            level: hostProf.level,
            vipLevel: hostProf.vipLevel,
            role: 'host',
            muted: false,
            seatNumber: 1,
          },
          {
            id: cohostProf.id,
            name: cohostProf.name,
            avatar: cohostProf.avatar,
            level: cohostProf.level,
            vipLevel: cohostProf.vipLevel,
            role: 'co-host',
            muted: false,
            seatNumber: 2,
            grants: { canManageMics: true, canManageSeats: true, canModerateChat: true },
          },
          {
            id: speakerProf.id,
            name: speakerProf.name,
            avatar: speakerProf.avatar,
            level: speakerProf.level,
            vipLevel: speakerProf.vipLevel,
            role: 'participant',
            muted: false,
            seatNumber: 4,
          },
        ],
        seats,
        seatRequests: [],
        messages: [
          {
            id: 'rm-sb-init',
            user: hostProf.name,
            text: 'Sandbox test room opened for audio & seat verification.',
            type: 'system',
          },
        ],
        lockedSeats: [],
        mutedUsers: [],
        bannedUsers: [],
        ludoState: createInitialLudoState(hostProf.name, hostProf.id),
      };
      roomsStore.set(sandboxRoom.id, sandboxRoom);
    }

    // Create sample sandbox Live Stream if not already seeded
    let sandboxStream = liveStreams.get('live_sandbox_01');
    if (!sandboxStream || !sandboxStream.isLive) {
      sandboxStream = {
        id: 'live_sandbox_01',
        hostId: hostProf.id,
        hostName: hostProf.name,
        hostAvatar: hostProf.avatar,
        channelName: 'live_live_sandbox_01',
        category: 'Popular',
        title: '[Test Sandbox] Live Camera & Audio Test',
        coverTheme: 'Crimson Studio',
        viewers: 1,
        viewerIds: [hostProf.id],
        likes: 0,
        level: hostProf.level,
        vipLevel: hostProf.vipLevel,
        isLive: true,
        hostCamOn: true,
        hostMicOn: true,
        cameraFacing: 'user',
        guestRequests: [],
        approvedGuests: [],
        mutedUsers: [],
        blockedUsers: [],
        comments: [],
      };
      liveStreams.set(sandboxStream.id, sandboxStream);
    }

    res.json({ ok: true, room: sandboxRoom, stream: sandboxStream });
  });

  // ==========================================
  // AGORA RTC TOKEN SERVICE
  // ==========================================
  app.post('/api/agora/token', requireSession, (req: AuthedRequest, res: Response) => {
    const session = req.vmSession!;
    const channelName = String(req.body?.channelName || '').trim();
    const channelType = req.body?.channelType === 'room' ? 'room' : 'live';
    const resourceId = String(req.body?.resourceId || '').trim();
    const requestedClientRole = String(req.body?.requestedRole || '').toLowerCase();

    if (!/^[a-zA-Z0-9_-]{3,64}$/.test(channelName)) {
      res.status(400).json({ error: 'Invalid channelName (must be 3-64 alphanumeric/_/- characters)' });
      return;
    }

    let isAuthorizedPublisher = false;
    if (channelType === 'live') {
      const stream = resourceId ? liveStreams.get(resourceId) : undefined;
      if (session.role === 'HOST') {
        isAuthorizedPublisher = !stream || stream.hostId === session.userId;
      } else if (session.role === 'GUEST') {
        isAuthorizedPublisher =
          session.guestApproved ||
          Boolean(stream?.approvedGuests.some((g) => g.userId === session.userId));
      }
    } else {
      const room = resourceId ? roomsStore.get(resourceId) : undefined;
      const roomMember = room?.members.find((m) => m.id === session.userId);
      const isSeated = Boolean(room?.seats.some((s) => s.occupantId === session.userId));
      if (session.role === 'HOST' || room?.hostId === session.userId) {
        isAuthorizedPublisher = !room || room.hostId === session.userId;
      } else if (
        isSeated ||
        roomMember?.role === 'co-host' ||
        roomMember?.role === 'admin' ||
        roomMember?.role === 'participant' ||
        session.role === 'CO_HOST' ||
        session.role === 'PARTICIPANT' ||
        (session.role === 'GUEST' && session.guestApproved)
      ) {
        isAuthorizedPublisher = true;
      }
    }

    if (requestedClientRole === 'publisher' && !isAuthorizedPublisher) {
      recordAudit({
        userId: session.userId,
        role: session.role,
        action: 'agora_publisher_token',
        resourceId: channelName,
        allowed: false,
        reason: 'Unauthorized publisher token attempt',
      });
      res.status(403).json({
        error: 'Forbidden: Only an authorized Host or approved Speaker/Guest may request a Publisher RTC token',
        role: session.role,
      });
      return;
    }

    const appId = (process.env.AGORA_APP_ID || '').trim();
    const appCertificate = (process.env.AGORA_APP_CERTIFICATE || '').trim();

    if (!appId || !appCertificate) {
      res.status(503).json({
        error: 'Agora RTC credentials (AGORA_APP_ID / AGORA_APP_CERTIFICATE) are not configured on the server.',
        missingEnv: [
          ...(!appId ? ['AGORA_APP_ID'] : []),
          ...(!appCertificate ? ['AGORA_APP_CERTIFICATE'] : []),
        ],
      });
      return;
    }

    const uid =
      typeof req.body?.uid === 'number' && req.body.uid > 0
        ? Math.floor(req.body.uid)
        : toNumericUid(session.userId);
    const expireSeconds = 3600;
    const rtcRole = isAuthorizedPublisher ? RtcRole.PUBLISHER : RtcRole.SUBSCRIBER;
    const token = RtcTokenBuilder.buildTokenWithUid(
      appId,
      appCertificate,
      channelName,
      uid,
      rtcRole,
      expireSeconds,
      expireSeconds
    );

    recordAudit({
      userId: session.userId,
      role: session.role,
      action: `agora_token_${isAuthorizedPublisher ? 'publisher' : 'subscriber'}`,
      resourceId: channelName,
      allowed: true,
    });

    res.json({
      token,
      appId,
      uid,
      channelName,
      channelType,
      role: isAuthorizedPublisher ? 'publisher' : 'subscriber',
      expiresAt: Date.now() + expireSeconds * 1000,
    });
  });

  // ==========================================
  // VIDEO LIVE API (Zero PK, Strict Roles)
  // ==========================================
  app.get('/api/live/streams', (_req: Request, res: Response) => {
    const pruned = pruneStaleStreamsAndRooms();
    if (pruned) schedulePersist();
    const active = Array.from(liveStreams.values())
      .filter((s) => s.isLive)
      .map(enrichStream);
    res.json({ streams: active, endedIds: Array.from(endedStreamIds).slice(-200) });
  });

  app.get('/api/live/streams/:id', (req: Request, res: Response) => {
    pruneStaleStreamsAndRooms();
    const stream = liveStreams.get(String(req.params.id));
    if (!stream || !stream.isLive) {
      res.status(404).json({ error: 'Active livestream not found' });
      return;
    }
    res.json({ stream: enrichStream(stream) });
  });

  app.post('/api/live/streams', requireSession, (req: AuthedRequest, res: Response) => {
    const session = req.vmSession!;
    if (session.role !== 'HOST') {
      res.status(403).json({ error: 'Forbidden: Only a Host session can start a broadcast' });
      return;
    }
    const now = Date.now();
    // End any stale previous active stream owned by the same host so duplicate zombie cards don't pile up
    liveStreams.forEach((existing) => {
      if (existing.isLive && existing.hostId === session.userId) {
        existing.isLive = false;
        endedStreamIds.add(existing.id);
        existing.approvedGuests = [];
        existing.guestRequests = [];
        broadcastRealtimeEvent('stream_updated', { streamId: existing.id, isLive: false });
      }
    });

    const prof = getOrCreateProfile(session.userId, session.username, session.avatar);
    const id = `stream-${now}-${Math.random().toString(36).slice(2, 6)}`;
    const channelName = `live_${id.replace(/[^a-zA-Z0-9_-]/g, '_')}`;
    const stream: ServerLiveStream = {
      id,
      hostId: session.userId,
      hostName: prof.name,
      hostAvatar: prof.avatar,
      channelName,
      category: req.body?.category === 'Following' ? 'Following' : 'Popular',
      title: String(req.body?.title || `${prof.name}'s Live`).slice(0, 80),
      coverTheme: String(req.body?.coverTheme || 'Crimson Studio').slice(0, 40),
      viewers: 1,
      viewerIds: [session.userId],
      likes: 0,
      level: prof.level,
      vipLevel: prof.vipLevel,
      isLive: true,
      hostCamOn: true,
      hostMicOn: true,
      cameraFacing: 'user',
      guestRequests: [],
      approvedGuests: [],
      mutedUsers: [],
      blockedUsers: [],
      comments: [],
      viewerHeartbeats: { [session.userId]: now },
      hostLastHeartbeatAt: now,
    };
    liveStreams.set(id, stream);
    recordAudit({ userId: session.userId, role: session.role, action: 'start_live', resourceId: id, allowed: true });
    schedulePersist(true);
    const enriched = enrichStream(stream);
    broadcastRealtimeEvent('streams_updated', { streamId: id, action: 'created' });
    broadcastRealtimeEvent('stream_updated', { streamId: id, isLive: true, stream: enriched });
    res.status(201).json({ stream: enriched });
  });

  app.post('/api/live/streams/:id/join', requireSession, (req: AuthedRequest, res: Response) => {
    const session = req.vmSession!;
    const streamId = String(req.params.id);
    let stream = liveStreams.get(streamId);
    if (!stream && !endedStreamIds.has(streamId) && req.body?.hydrate?.hostId) {
      const hyd = req.body.hydrate as {
        hostId: string;
        hostName?: string;
        hostAvatar?: string;
        channelName?: string;
        title?: string;
        category?: 'Following' | 'Popular';
      };
      const cleanHostId = String(hyd.hostId).trim().slice(0, 64);
      if (cleanHostId && /^[a-zA-Z0-9_-]+$/.test(streamId)) {
        const hostProf = getOrCreateProfile(
          cleanHostId,
          typeof hyd.hostName === 'string' ? hyd.hostName : undefined,
          typeof hyd.hostAvatar === 'string' ? hyd.hostAvatar : undefined
        );
        const nowHyd = Date.now();
        stream = {
          id: streamId,
          hostId: cleanHostId,
          hostName: hostProf.name,
          hostAvatar: hostProf.avatar || DEFAULT_SVG_AVATAR,
          channelName:
            typeof hyd.channelName === 'string' && /^[a-zA-Z0-9_-]{3,64}$/.test(hyd.channelName)
              ? hyd.channelName
              : `live_${streamId.replace(/[^a-zA-Z0-9_-]/g, '_')}`,
          category: hyd.category === 'Following' ? 'Following' : 'Popular',
          title: String(hyd.title || `${hostProf.name}'s Live`).slice(0, 80),
          coverTheme: 'Crimson Studio',
          viewers: 1,
          viewerIds: [cleanHostId],
          likes: 0,
          level: hostProf.level,
          vipLevel: hostProf.vipLevel,
          isLive: true,
          hostCamOn: true,
          hostMicOn: true,
          cameraFacing: 'user',
          guestRequests: [],
          approvedGuests: [],
          mutedUsers: [],
          blockedUsers: [],
          comments: [],
          viewerHeartbeats: { [cleanHostId]: nowHyd },
          hostLastHeartbeatAt: nowHyd,
        };
        liveStreams.set(streamId, stream);
        schedulePersist(true);
      }
    }
    if (!stream || !stream.isLive) {
      res.status(404).json({ error: 'Active livestream not found' });
      return;
    }
    if (stream.blockedUsers.includes(session.userId)) {
      res.status(403).json({ error: 'You are blocked from this livestream' });
      return;
    }
    const now = Date.now();
    const prof = getOrCreateProfile(session.userId, session.username, session.avatar);
    if (!stream.viewerHeartbeats) stream.viewerHeartbeats = {};
    stream.viewerHeartbeats[session.userId] = now;
    if (stream.hostId === session.userId) {
      stream.hostLastHeartbeatAt = now;
    }
    if (!stream.viewerIds.includes(session.userId)) {
      stream.viewerIds.push(session.userId);
      stream.viewers = Math.max(1, stream.viewerIds.length);
      stream.comments.push({
        id: `lc-${now}-${Math.random().toString(36).slice(2, 5)}`,
        user: prof.name,
        text: `${prof.name} joined the live`,
      });
      if (stream.comments.length > 80) stream.comments.shift();
      schedulePersist();
      broadcastRealtimeEvent('streams_updated', { streamId: stream.id, action: 'join' });
    }
    const enriched = enrichStream(stream);
    broadcastRealtimeEvent('stream_updated', { streamId: stream.id, isLive: true, stream: enriched });
    res.json({ ok: true, stream: enriched });
  });

  app.post('/api/live/streams/:id/heartbeat', requireSession, (req: AuthedRequest, res: Response) => {
    const session = req.vmSession!;
    const stream = liveStreams.get(String(req.params.id));
    if (!stream || !stream.isLive) {
      res.status(404).json({ error: 'Active livestream not found' });
      return;
    }
    const now = Date.now();
    if (!stream.viewerHeartbeats) stream.viewerHeartbeats = {};
    stream.viewerHeartbeats[session.userId] = now;
    if (stream.hostId === session.userId) {
      stream.hostLastHeartbeatAt = now;
    } else if (!stream.viewerIds.includes(session.userId) && !stream.blockedUsers.includes(session.userId)) {
      stream.viewerIds.push(session.userId);
      stream.viewers = Math.max(1, stream.viewerIds.length);
    }
    res.json({ ok: true, viewers: stream.viewers, isLive: stream.isLive });
  });

  app.post('/api/live/streams/:id/leave', requireSession, (req: AuthedRequest, res: Response) => {
    const session = req.vmSession!;
    const stream = liveStreams.get(String(req.params.id));
    if (!stream) {
      res.status(404).json({ error: 'Livestream not found' });
      return;
    }
    if (stream.hostId === session.userId) {
      if (req.body?.hostEnd === true) {
        stream.isLive = false;
        endedStreamIds.add(stream.id);
        stream.approvedGuests = [];
        stream.guestRequests = [];
        schedulePersist(true);
        const enriched = enrichStream(stream);
        broadcastRealtimeEvent('streams_updated', { streamId: stream.id, action: 'ended' });
        broadcastRealtimeEvent('stream_updated', { streamId: stream.id, isLive: false, stream: enriched });
        res.json({ ok: true, isLive: false, stream: enriched });
        return;
      }
      res.status(400).json({ error: 'Hosts must end the broadcast via /end' });
      return;
    }
    stream.viewerIds = stream.viewerIds.filter((id) => id !== session.userId);
    if (stream.viewerHeartbeats) delete stream.viewerHeartbeats[session.userId];
    stream.approvedGuests = stream.approvedGuests.filter((g) => g.userId !== session.userId);
    stream.guestRequests = stream.guestRequests.filter((r) => r.userId !== session.userId);
    stream.viewers = Math.max(1, stream.viewerIds.length);
    schedulePersist();
    const enriched = enrichStream(stream);
    broadcastRealtimeEvent('streams_updated', { streamId: stream.id, action: 'leave' });
    broadcastRealtimeEvent('stream_updated', { streamId: stream.id, isLive: stream.isLive, stream: enriched });
    res.json({ ok: true, isLive: stream.isLive, viewers: stream.viewers });
  });

  app.post('/api/live/streams/:id/end', requireSession, (req: AuthedRequest, res: Response) => {
    const session = req.vmSession!;
    const stream = liveStreams.get(String(req.params.id));
    if (!stream) {
      res.status(404).json({ error: 'Livestream not found' });
      return;
    }
    if (stream.hostId !== session.userId) {
      recordAudit({
        userId: session.userId,
        role: session.role,
        action: 'live:end_live',
        resourceId: stream.id,
        allowed: false,
        reason: 'Only the host owner can end this livestream',
      });
      res.status(403).json({ error: 'Forbidden: Only the broadcast host can end this livestream' });
      return;
    }
    stream.isLive = false;
    endedStreamIds.add(stream.id);
    stream.approvedGuests = [];
    stream.guestRequests = [];
    recordAudit({ userId: session.userId, role: session.role, action: 'live:end_live', resourceId: stream.id, allowed: true });
    schedulePersist(true);
    const enriched = enrichStream(stream);
    broadcastRealtimeEvent('streams_updated', { streamId: stream.id, action: 'ended' });
    broadcastRealtimeEvent('stream_updated', { streamId: stream.id, isLive: false, stream: enriched });
    res.json({ ok: true, stream: enriched });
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
    recordAudit({
      userId: session.userId,
      role: session.role,
      action: `live:${action}`,
      resourceId: stream.id,
      allowed: check.allowed,
      reason: check.reason,
    });
    if (!check.allowed) {
      res.status(403).json({ error: check.reason, role: session.role, action });
      return;
    }

    const now = Date.now();
    if (!stream.viewerHeartbeats) stream.viewerHeartbeats = {};
    stream.viewerHeartbeats[session.userId] = now;
    if (stream.hostId === session.userId) stream.hostLastHeartbeatAt = now;
    const actorProf = getOrCreateProfile(session.userId, session.username, session.avatar);

    if (action === 'end_live') {
      stream.isLive = false;
      endedStreamIds.add(stream.id);
      stream.approvedGuests = [];
    }
    if (action === 'start_own_live') stream.isLive = true;
    if (action === 'toggle_camera') {
      stream.hostCamOn =
        typeof req.body?.enabled === 'boolean' ? req.body.enabled : !stream.hostCamOn;
    }
    if (action === 'toggle_mic') {
      stream.hostMicOn =
        typeof req.body?.enabled === 'boolean' ? req.body.enabled : !stream.hostMicOn;
    }
    if (action === 'flip_camera') {
      const requested = req.body?.facing;
      stream.cameraFacing =
        requested === 'user' || requested === 'environment'
          ? requested
          : stream.cameraFacing === 'user'
          ? 'environment'
          : 'user';
    }
    if (action === 'update_title' && req.body?.title) {
      stream.title = String(req.body.title).slice(0, 80);
    }
    if (action === 'comment' && req.body?.text) {
      stream.comments.push({
        id: `lc-${now}-${Math.random().toString(36).slice(2, 5)}`,
        user: actorProf.name,
        text: String(req.body.text).slice(0, 300),
      });
      if (stream.comments.length > 80) stream.comments.shift();
    }
    if (action === 'gift' && req.body?.giftId) {
      const gift = giftCatalog.find((g) => g.id === req.body.giftId);
      if (gift) {
        stream.comments.push({
          id: `lc-gift-${now}-${Math.random().toString(36).slice(2, 5)}`,
          user: actorProf.name,
          text: `sent ${gift.name}!`,
          badge: '🎁',
          isGift: true,
        });
        if (stream.comments.length > 80) stream.comments.shift();
      }
    }
    if (action === 'request_guest') {
      if (!stream.guestRequests.some((r) => r.userId === session.userId)) {
        stream.guestRequests.push({
          userId: session.userId,
          username: actorProf.name,
          avatar: actorProf.avatar,
        });
      }
    }
    if (action === 'accept_guest') {
      const targetId = String(req.body?.targetUserId || '');
      const targetProf = serverProfiles.get(targetId) || sandboxProfiles.get(targetId);
      const targetName = targetProf?.name || String(req.body?.targetUsername || 'Guest');
      stream.guestRequests = stream.guestRequests.filter((r) => r.userId !== targetId);
      if (!stream.approvedGuests.some((g) => g.userId === targetId)) {
        stream.approvedGuests.push({
          userId: targetId,
          username: targetName,
          avatar: targetProf?.avatar || DEFAULT_SVG_AVATAR,
          muted: false,
          camOn: true,
        });
      }
      sessions.forEach((s) => {
        if (s.userId === targetId) s.guestApproved = true;
      });
    }
    if (action === 'reject_guest') {
      const targetId = String(req.body?.targetUserId || '');
      stream.guestRequests = stream.guestRequests.filter((r) => r.userId !== targetId);
    }
    if (action === 'remove_guest' || action === 'leave_guest') {
      const targetId = action === 'leave_guest' ? session.userId : String(req.body?.targetUserId || '');
      stream.approvedGuests = stream.approvedGuests.filter((g) => g.userId !== targetId);
      sessions.forEach((s) => {
        if (s.userId === targetId) s.guestApproved = false;
      });
    }
    if (action === 'guest_camera' || action === 'guest_mic') {
      const g = stream.approvedGuests.find((item) => item.userId === session.userId);
      if (g) {
        if (action === 'guest_camera') {
          g.camOn = typeof req.body?.enabled === 'boolean' ? req.body.enabled : !g.camOn;
        }
        if (action === 'guest_mic') {
          g.muted = typeof req.body?.enabled === 'boolean' ? !req.body.enabled : !g.muted;
        }
      }
    }
    if (action === 'mute_viewer' && req.body?.targetUserId) {
      const tid = String(req.body.targetUserId);
      if (!stream.mutedUsers.includes(tid)) stream.mutedUsers.push(tid);
    }
    if (action === 'block_viewer' && req.body?.targetUserId) {
      const tid = String(req.body.targetUserId);
      if (!stream.blockedUsers.includes(tid)) stream.blockedUsers.push(tid);
      stream.viewerIds = stream.viewerIds.filter((id) => id !== tid);
      stream.approvedGuests = stream.approvedGuests.filter((g) => g.userId !== tid);
      stream.viewers = Math.max(1, stream.viewerIds.length);
    }

    schedulePersist();
    const enriched = enrichStream(stream);
    broadcastRealtimeEvent('stream_updated', { streamId: stream.id, isLive: stream.isLive, stream: enriched });
    if (action === 'end_live' || action === 'update_title') {
      broadcastRealtimeEvent('streams_updated', { streamId: stream.id, action });
    }
    res.json({ ok: true, action, role: session.role, stream: enriched });
  });

  // ==========================================
  // PARTY ROOMS API (Zero PK, Backgrounds & Ludo)
  // ==========================================
  app.get('/api/rooms', (_req: Request, res: Response) => {
    const pruned = pruneStaleStreamsAndRooms();
    if (pruned) schedulePersist();
    const active = Array.from(roomsStore.values())
      .filter((r) => r.status === 'active')
      .map(enrichRoom);
    res.json({ rooms: active, closedIds: Array.from(closedRoomIds).slice(-200) });
  });

  app.get('/api/rooms/:id', requireSession, (req: AuthedRequest, res: Response) => {
    pruneStaleStreamsAndRooms();
    const room = roomsStore.get(String(req.params.id));
    if (!room || room.status !== 'active') {
      res.status(404).json({ error: 'Active room not found' });
      return;
    }
    res.json({ room: enrichRoom(room) });
  });

  app.post('/api/rooms', requireSession, (req: AuthedRequest, res: Response) => {
    const session = req.vmSession!;
    const now = Date.now();
    // Close any previous active room owned by the same host so stale cards don't pile up
    roomsStore.forEach((existing) => {
      if (existing.status === 'active' && existing.hostId === session.userId) {
        existing.status = 'closed';
        closedRoomIds.add(existing.id);
        existing.membersCount = 0;
        broadcastRealtimeEvent('rooms_updated', { roomId: existing.id, action: 'ended' });
        broadcastRealtimeEvent('room_updated', { roomId: existing.id, status: 'closed' });
      }
    });
    const prof = getOrCreateProfile(session.userId, session.username, session.avatar);
    const id = `r-${now}-${Math.random().toString(36).slice(2, 6)}`;
    const roomCode = String(Math.floor(100000 + Math.random() * 900000));
    const roomType = String(req.body?.roomType || 'Party Room').slice(0, 30);
    const catInput = String(req.body?.category || 'Party');
    const validCats: ServerRoom['category'][] = ['Popular', 'Party', 'Chat', 'Music', 'Gaming'];
    const category = validCats.includes(catInput as ServerRoom['category'])
      ? (catInput as ServerRoom['category'])
      : 'Party';
    const validThemes: ServerRoom['backgroundTheme'][] = ['Royal', 'Luxury', 'Neon', 'Nature', 'Galaxy'];
    const bgTheme = validThemes.includes(req.body?.backgroundTheme) ? req.body.backgroundTheme : 'Royal';

    const room: ServerRoom = {
      id,
      roomCode,
      channelName: `room_${roomCode}`,
      title: String(req.body?.title || `${prof.name}'s Party Room`).slice(0, 80),
      roomType,
      category,
      privacy:
        req.body?.privacy === 'Private' || req.body?.privacy === 'Friends Only'
          ? req.body.privacy
          : 'Public',
      hostId: session.userId,
      hostName: prof.name,
      hostAvatar: prof.avatar || DEFAULT_SVG_AVATAR,
      hostLevel: prof.level,
      vipLevel: prof.vipLevel,
      topic: String(req.body?.topic || 'Open Voice Chat & Party').slice(0, 100),
      announcement: String(req.body?.announcement || 'Welcome! Be respectful and enjoy the party.').slice(0, 240),
      backgroundTheme: bgTheme,
      backgroundUrl: typeof req.body?.backgroundUrl === 'string' ? req.body.backgroundUrl.slice(0, 500) : '',
      ludoEnabled: true,
      status: 'active',
      chatEnabled: true,
      giftsEnabled: true,
      seatRequestsEnabled: true,
      membersCount: 1,
      members: [
        {
          id: session.userId,
          name: prof.name,
          avatar: prof.avatar || DEFAULT_SVG_AVATAR,
          level: prof.level,
          vipLevel: prof.vipLevel,
          role: 'host',
          muted: false,
          seatNumber: 1,
        },
      ],
      seats: buildInitialSeats({
        id: session.userId,
        name: prof.name,
        avatar: prof.avatar || DEFAULT_SVG_AVATAR,
        level: prof.level,
        vipLevel: prof.vipLevel,
      }),
      seatRequests: [],
      messages: [
        {
          id: `rm-sys-${now}`,
          user: prof.name,
          text: `${prof.name} opened this room.`,
          type: 'system',
        },
      ],
      lockedSeats: [],
      mutedUsers: [],
      bannedUsers: [],
      ludoState: createInitialLudoState(prof.name, session.userId),
      memberHeartbeats: { [session.userId]: now },
      hostLastHeartbeatAt: now,
    };
    roomsStore.set(id, room);
    recordAudit({ userId: session.userId, role: session.role, action: 'create_room', resourceId: id, allowed: true });
    schedulePersist(true);
    const enriched = enrichRoom(room);
    broadcastRealtimeEvent('rooms_updated', { roomId: id, action: 'created' });
    broadcastRealtimeEvent('room_updated', { roomId: id, status: 'active', room: enriched });
    res.status(201).json({ room: enriched });
  });

  app.post('/api/rooms/:id/join', requireSession, (req: AuthedRequest, res: Response) => {
    const session = req.vmSession!;
    const roomId = String(req.params.id);
    let room = roomsStore.get(roomId);
    if (!room && !closedRoomIds.has(roomId) && req.body?.hydrate?.hostId) {
      const hyd = req.body.hydrate as {
        roomCode?: string;
        channelName?: string;
        title?: string;
        category?: string;
        privacy?: 'Public' | 'Private' | 'Friends Only';
        hostId: string;
        hostName?: string;
        hostAvatar?: string;
        backgroundTheme?: ServerRoom['backgroundTheme'];
        backgroundUrl?: string;
      };
      const cleanHostId = String(hyd.hostId).trim().slice(0, 64);
      if (cleanHostId && /^[a-zA-Z0-9_-]+$/.test(roomId)) {
        const hostProf = getOrCreateProfile(
          cleanHostId,
          typeof hyd.hostName === 'string' ? hyd.hostName : undefined,
          typeof hyd.hostAvatar === 'string' ? hyd.hostAvatar : undefined
        );
        const nowHyd = Date.now();
        const code =
          typeof hyd.roomCode === 'string' && hyd.roomCode.trim()
            ? hyd.roomCode.trim().slice(0, 16)
            : String(Math.floor(100000 + Math.random() * 900000));
        const validCats: ServerRoom['category'][] = ['Popular', 'Party', 'Chat', 'Music', 'Gaming'];
        const cat = validCats.includes(hyd.category as ServerRoom['category'])
          ? (hyd.category as ServerRoom['category'])
          : 'Party';
        const validThemes: ServerRoom['backgroundTheme'][] = ['Royal', 'Luxury', 'Neon', 'Nature', 'Galaxy'];
        const bgTheme = validThemes.includes(hyd.backgroundTheme as ServerRoom['backgroundTheme'])
          ? (hyd.backgroundTheme as ServerRoom['backgroundTheme'])
          : 'Royal';
        room = {
          id: roomId,
          roomCode: code,
          channelName:
            typeof hyd.channelName === 'string' && /^[a-zA-Z0-9_-]{3,64}$/.test(hyd.channelName)
              ? hyd.channelName
              : `room_${code}`,
          title: String(hyd.title || `${hostProf.name}'s Party Room`).slice(0, 80),
          roomType: 'Party Room',
          category: cat,
          privacy:
            hyd.privacy === 'Private' || hyd.privacy === 'Friends Only' ? hyd.privacy : 'Public',
          hostId: cleanHostId,
          hostName: hostProf.name,
          hostAvatar: hostProf.avatar || DEFAULT_SVG_AVATAR,
          hostLevel: hostProf.level,
          vipLevel: hostProf.vipLevel,
          topic: 'Open Voice Chat & Party',
          announcement: 'Welcome! Be respectful and enjoy the party.',
          backgroundTheme: bgTheme,
          backgroundUrl: typeof hyd.backgroundUrl === 'string' ? hyd.backgroundUrl.slice(0, 500) : '',
          ludoEnabled: true,
          status: 'active',
          chatEnabled: true,
          giftsEnabled: true,
          seatRequestsEnabled: true,
          membersCount: 1,
          members: [
            {
              id: cleanHostId,
              name: hostProf.name,
              avatar: hostProf.avatar || DEFAULT_SVG_AVATAR,
              level: hostProf.level,
              vipLevel: hostProf.vipLevel,
              role: 'host',
              muted: false,
              seatNumber: 1,
            },
          ],
          seats: buildInitialSeats({
            id: cleanHostId,
            name: hostProf.name,
            avatar: hostProf.avatar || DEFAULT_SVG_AVATAR,
            level: hostProf.level,
            vipLevel: hostProf.vipLevel,
          }),
          seatRequests: [],
          messages: [
            {
              id: `rm-sys-${nowHyd}`,
              user: hostProf.name,
              text: `${hostProf.name} opened this room.`,
              type: 'system',
            },
          ],
          lockedSeats: [],
          mutedUsers: [],
          bannedUsers: [],
          ludoState: createInitialLudoState(hostProf.name, cleanHostId),
          memberHeartbeats: { [cleanHostId]: nowHyd },
          hostLastHeartbeatAt: nowHyd,
        };
        roomsStore.set(roomId, room);
        schedulePersist(true);
      }
    }
    if (!room || room.status !== 'active') {
      res.status(404).json({ error: 'Active room not found' });
      return;
    }
    if (room.bannedUsers.includes(session.userId)) {
      res.status(403).json({ error: 'Forbidden: You are banned from this room' });
      return;
    }
    const now = Date.now();
    if (!room.memberHeartbeats) room.memberHeartbeats = {};
    room.memberHeartbeats[session.userId] = now;
    if (room.hostId === session.userId) room.hostLastHeartbeatAt = now;

    const prof = getOrCreateProfile(session.userId, session.username, session.avatar);
    const alreadyIn = room.members.find((m) => m.id === session.userId);
    if (!alreadyIn) {
      room.members.push({
        id: session.userId,
        name: prof.name,
        avatar: prof.avatar || DEFAULT_SVG_AVATAR,
        level: prof.level,
        vipLevel: prof.vipLevel,
        role: room.hostId === session.userId ? 'host' : 'viewer',
        muted: false,
      });
      room.membersCount = room.members.length;
      room.messages.push({
        id: `rm-join-${now}-${Math.random().toString(36).slice(2, 5)}`,
        user: prof.name,
        text: `${prof.name} joined this room.`,
        type: 'system',
      });
      if (room.messages.length > 100) room.messages.shift();
      schedulePersist();
      broadcastRealtimeEvent('rooms_updated', { roomId: room.id, action: 'join' });
    }
    const enriched = enrichRoom(room);
    broadcastRealtimeEvent('room_updated', { roomId: room.id, status: 'active', room: enriched });
    res.json({ ok: true, room: enriched });
  });

  app.post('/api/rooms/:id/heartbeat', requireSession, (req: AuthedRequest, res: Response) => {
    const session = req.vmSession!;
    const room = roomsStore.get(String(req.params.id));
    if (!room || room.status !== 'active') {
      res.status(404).json({ error: 'Active room not found' });
      return;
    }
    const now = Date.now();
    if (!room.memberHeartbeats) room.memberHeartbeats = {};
    room.memberHeartbeats[session.userId] = now;
    if (room.hostId === session.userId) {
      room.hostLastHeartbeatAt = now;
    }
    res.json({ ok: true, status: room.status, membersCount: room.membersCount });
  });

  app.post('/api/rooms/:id/leave', requireSession, (req: AuthedRequest, res: Response) => {
    const session = req.vmSession!;
    const room = roomsStore.get(String(req.params.id));
    if (!room) {
      res.status(404).json({ error: 'Room not found' });
      return;
    }
    if (session.userId === room.hostId) {
      if (req.body?.hostEnd === true) {
        room.status = 'closed';
        closedRoomIds.add(room.id);
        room.membersCount = 0;
        schedulePersist(true);
        const enriched = enrichRoom(room);
        broadcastRealtimeEvent('rooms_updated', { roomId: room.id, action: 'ended' });
        broadcastRealtimeEvent('room_updated', { roomId: room.id, status: 'closed', room: enriched });
        res.json({ ok: true, status: 'closed', membersCount: 0 });
        return;
      }
      // Host remains attached to Seat #1 until explicit /end or idle timeout
      res.json({ ok: true, status: room.status, membersCount: room.membersCount });
      return;
    }
    const leavingMember = room.members.find((m) => m.id === session.userId);
    if (room.memberHeartbeats) delete room.memberHeartbeats[session.userId];
    if (leavingMember) {
      room.members = room.members.filter((m) => m.id !== session.userId);
      room.seats = room.seats.map((s) =>
        s.occupantId === session.userId && s.seatNumber > 1
          ? { ...s, occupantId: undefined, occupantName: undefined, occupantAvatar: undefined, occupantLevel: undefined, vipLevel: undefined, muted: false }
          : s
      );
      room.seatRequests = room.seatRequests.filter((r) => r.userId !== session.userId);
      room.membersCount = Math.max(0, room.members.length);
      room.messages.push({
        id: `rm-leave-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        user: leavingMember.name,
        text: `${leavingMember.name} left this room.`,
        type: 'system',
      });
      if (room.messages.length > 100) room.messages.shift();
      schedulePersist();
      const enriched = enrichRoom(room);
      broadcastRealtimeEvent('rooms_updated', { roomId: room.id, action: 'leave' });
      broadcastRealtimeEvent('room_updated', { roomId: room.id, status: room.status, room: enriched });
    }
    res.json({ ok: true, status: room.status, membersCount: room.membersCount });
  });

  app.post('/api/rooms/:id/end', requireSession, (req: AuthedRequest, res: Response) => {
    const session = req.vmSession!;
    const room = roomsStore.get(String(req.params.id));
    if (!room) {
      res.status(404).json({ error: 'Room not found' });
      return;
    }
    if (room.hostId !== session.userId) {
      recordAudit({
        userId: session.userId,
        role: session.role,
        action: 'room:end_room',
        resourceId: room.id,
        allowed: false,
        reason: 'Only the room host owner can end this room',
      });
      res.status(403).json({ error: 'Forbidden: Only the room host owner can end this room' });
      return;
    }
    room.status = 'closed';
    closedRoomIds.add(room.id);
    room.membersCount = 0;
    room.messages.push({
      id: `rm-end-${Date.now()}`,
      user: room.hostName,
      text: 'Host ended the party room.',
      type: 'system',
    });
    recordAudit({ userId: session.userId, role: session.role, action: 'room:end_room', resourceId: room.id, allowed: true });
    schedulePersist(true);
    const enriched = enrichRoom(room);
    broadcastRealtimeEvent('rooms_updated', { roomId: room.id, action: 'ended' });
    broadcastRealtimeEvent('room_updated', { roomId: room.id, status: 'closed', room: enriched });
    res.json({ ok: true, room: enriched });
  });

  app.post('/api/rooms/:id/control', requireSession, (req: AuthedRequest, res: Response) => {
    const session = req.vmSession!;
    const room = roomsStore.get(String(req.params.id));
    if (!room || room.status !== 'active') {
      res.status(404).json({ error: 'Active room not found' });
      return;
    }

    const action = String(req.body?.action || '');
    const check = canPerformRoomAction(session, room, action);
    recordAudit({
      userId: session.userId,
      role: session.role,
      action: `room:${action}`,
      resourceId: room.id,
      allowed: check.allowed,
      reason: check.reason,
    });
    if (!check.allowed) {
      res.status(403).json({ error: check.reason, role: session.role, action });
      return;
    }

    const prof = getOrCreateProfile(session.userId, session.username, session.avatar);

    if (action === 'toggle_chat') room.chatEnabled = !room.chatEnabled;
    if (action === 'toggle_gifts') room.giftsEnabled = !room.giftsEnabled;

    if (action === 'chat' && req.body?.text) {
      room.messages.push({
        id: `rm-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        user: prof.name,
        text: String(req.body.text).slice(0, 400),
        type: 'chat',
      });
      if (room.messages.length > 100) room.messages.shift();
    }

    if (action === 'gift' && req.body?.giftId) {
      const gift = giftCatalog.find((g) => g.id === req.body.giftId);
      if (gift) {
        room.messages.push({
          id: `rm-gift-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          user: prof.name,
          badge: '🎁',
          text: `sent ${gift.name}!`,
          type: 'gift',
        });
        if (room.messages.length > 100) room.messages.shift();
      }
    }

    if (action === 'request_seat') {
      if (!room.seatRequests.some((r) => r.userId === session.userId)) {
        room.seatRequests.push({
          userId: session.userId,
          name: prof.name,
          avatar: prof.avatar,
          level: prof.level,
        });
      }
    }

    if (action === 'accept_seat') {
      const targetId = String(req.body?.targetUserId || '');
      const reqEntry = room.seatRequests.find((r) => r.userId === targetId);
      room.seatRequests = room.seatRequests.filter((r) => r.userId !== targetId);
      const seat = room.seats.find((s) => s.seatNumber > 1 && !s.occupantId && !s.locked);
      if (seat && targetId) {
        const targetProf = serverProfiles.get(targetId) || sandboxProfiles.get(targetId);
        seat.occupantId = targetId;
        seat.occupantName = reqEntry?.name || targetProf?.name || String(req.body?.targetUsername || 'Guest');
        seat.occupantAvatar = reqEntry?.avatar || targetProf?.avatar || DEFAULT_SVG_AVATAR;
        seat.occupantLevel = reqEntry?.level ?? targetProf?.level ?? 0;
        seat.vipLevel = targetProf?.vipLevel ?? 0;
        seat.muted = false;
        const member = room.members.find((m) => m.id === targetId);
        if (member) {
          member.role = member.role === 'viewer' ? 'participant' : member.role;
          member.seatNumber = seat.seatNumber;
          member.muted = false;
        }
        sessions.forEach((s) => {
          if (s.userId === targetId) {
            s.role = s.role === 'VIEWER' ? 'PARTICIPANT' : s.role;
            s.guestApproved = true;
          }
        });
      }
    }

    if (action === 'reject_seat') {
      const targetId = String(req.body?.targetUserId || '');
      room.seatRequests = room.seatRequests.filter((r) => r.userId !== targetId);
    }

    if (action === 'leave_seat' || action === 'remove_from_seat') {
      const targetId = action === 'leave_seat' ? session.userId : String(req.body?.targetUserId || '');
      room.seats = room.seats.map((s) =>
        s.occupantId === targetId && s.seatNumber > 1
          ? { ...s, occupantId: undefined, occupantName: undefined, occupantAvatar: undefined, occupantLevel: undefined, vipLevel: undefined, muted: false }
          : s
      );
      const member = room.members.find((m) => m.id === targetId);
      if (member && member.role === 'participant') {
        member.role = 'viewer';
        member.seatNumber = undefined;
        member.muted = false;
      }
      sessions.forEach((s) => {
        if (s.userId === targetId && s.role === 'PARTICIPANT') {
          s.role = 'VIEWER';
          s.guestApproved = false;
        }
      });
    }

    if (action === 'own_mic') {
      const currentSeat = room.seats.find((s) => s.occupantId === session.userId);
      const member = room.members.find((m) => m.id === session.userId);
      const currentMuted = Boolean(currentSeat?.muted ?? member?.muted ?? false);
      const nextMuted = typeof req.body?.muted === 'boolean' ? req.body.muted : !currentMuted;
      room.seats = room.seats.map((s) =>
        s.occupantId === session.userId ? { ...s, muted: nextMuted } : s
      );
      if (member) member.muted = nextMuted;
    }

    if (action === 'mute_participant' && req.body?.targetUserId) {
      const tid = String(req.body.targetUserId);
      const currentSeat = room.seats.find((s) => s.occupantId === tid);
      const member = room.members.find((m) => m.id === tid);
      const nextMuted =
        typeof req.body?.muted === 'boolean'
          ? req.body.muted
          : !(currentSeat?.muted ?? member?.muted ?? false);
      room.seats = room.seats.map((s) => (s.occupantId === tid ? { ...s, muted: nextMuted } : s));
      if (member) member.muted = nextMuted;
    }

    if ((action === 'lock_seat' || action === 'unlock_seat') && typeof req.body?.seatNumber === 'number') {
      const seatNo = Number(req.body.seatNumber);
      const locked = action === 'lock_seat';
      room.seats = room.seats.map((s) => (s.seatNumber === seatNo ? { ...s, locked } : s));
      room.lockedSeats = room.seats.filter((s) => s.locked).map((s) => s.seatNumber);
    }

    if (action === 'update_background') {
      const validThemes: ServerRoom['backgroundTheme'][] = ['Royal', 'Luxury', 'Neon', 'Nature', 'Galaxy'];
      if (validThemes.includes(req.body?.backgroundTheme)) {
        room.backgroundTheme = req.body.backgroundTheme;
      }
      if (typeof req.body?.backgroundUrl === 'string') {
        room.backgroundUrl = req.body.backgroundUrl.slice(0, 500);
      }
    }

    if (action === 'update_room') {
      if (typeof req.body?.title === 'string' && req.body.title.trim()) {
        room.title = req.body.title.trim().slice(0, 80);
      }
      if (typeof req.body?.announcement === 'string') {
        room.announcement = req.body.announcement.slice(0, 240);
      }
      if (req.body?.privacy === 'Public' || req.body?.privacy === 'Private' || req.body?.privacy === 'Friends Only') {
        room.privacy = req.body.privacy;
      }
    }

    if (action === 'assign_role' && req.body?.targetUserId) {
      const tid = String(req.body.targetUserId);
      const targetRole = String(req.body?.role || 'viewer') as ServerRoomMember['role'];
      const grants: Partial<CoHostGrants> = req.body?.grants || {};
      const member = room.members.find((m) => m.id === tid);
      if (member && member.id !== room.hostId) {
        member.role = targetRole;
        member.grants = grants;
      }
    }

    if (action === 'ludo_action') {
      const ludoCmd = String(req.body?.command || 'roll');
      if (ludoCmd === 'start' && room.hostId === session.userId) {
        const seated = room.seats
          .filter((s) => s.occupantId && s.occupantName)
          .slice(0, 4);
        const colors: Array<'red' | 'green' | 'yellow' | 'blue'> = ['red', 'green', 'yellow', 'blue'];
        room.ludoState = {
          active: true,
          status: 'playing',
          currentTurnIndex: 0,
          diceValue: null,
          rolledThisTurn: false,
          lastEvent: `${prof.name} started Ludo!`,
          players: colors.map((c, idx) => ({
            color: c,
            name: seated[idx]?.occupantName || `Player ${idx + 1}`,
            uid: seated[idx]?.occupantId,
            tokens: [0, 1, 2, 3].map((id) => ({ id, progress: -1 })),
          })),
        };
      } else if (ludoCmd === 'reset' && room.hostId === session.userId) {
        room.ludoState = createInitialLudoState(room.hostName, room.hostId);
      } else if (ludoCmd === 'roll' && room.ludoState.status === 'playing') {
        const val = Math.floor(Math.random() * 6) + 1;
        room.ludoState.diceValue = val;
        room.ludoState.rolledThisTurn = true;
        const currentPlayer = room.ludoState.players[room.ludoState.currentTurnIndex];
        room.ludoState.lastEvent = `${currentPlayer?.name || 'Player'} rolled a ${val}!`;
      } else if (ludoCmd === 'move' && room.ludoState.status === 'playing' && room.ludoState.diceValue) {
        const tokenId = Number(req.body?.tokenId ?? 0);
        const p = room.ludoState.players[room.ludoState.currentTurnIndex];
        const token = p?.tokens.find((t) => t.id === tokenId) || p?.tokens[0];
        if (token) {
          const dice = room.ludoState.diceValue;
          if (token.progress === -1 && dice === 6) {
            token.progress = 0;
          } else if (token.progress >= 0) {
            token.progress = Math.min(56, token.progress + dice);
          }
          if (p.tokens.every((t) => t.progress >= 56)) {
            room.ludoState.status = 'finished';
            room.ludoState.winner = p.name;
            room.ludoState.lastEvent = `🏆 ${p.name} won the Ludo match!`;
          } else {
            if (dice !== 6) {
              room.ludoState.currentTurnIndex = (room.ludoState.currentTurnIndex + 1) % room.ludoState.players.length;
            }
            room.ludoState.diceValue = null;
            room.ludoState.rolledThisTurn = false;
            const nextP = room.ludoState.players[room.ludoState.currentTurnIndex];
            room.ludoState.lastEvent = `${nextP.name}'s turn`;
          }
        }
      }
    }

    if (room.hostId === session.userId) {
      room.hostLastHeartbeatAt = Date.now();
    }
    if (!room.memberHeartbeats) room.memberHeartbeats = {};
    room.memberHeartbeats[session.userId] = Date.now();

    schedulePersist();
    const enriched = enrichRoom(room);
    broadcastRealtimeEvent('room_updated', { roomId: room.id, status: room.status, room: enriched });
    if (action === 'update_room' || action === 'accept_seat' || action === 'leave_seat' || action === 'remove_from_seat') {
      broadcastRealtimeEvent('rooms_updated', { roomId: room.id, action });
    }
    res.json({ ok: true, action, role: session.role, room: enriched });
  });

  // ==========================================
  // PROFILE, USERS, FOLLOW & COOLDOWN APIs
  // ==========================================
  app.get('/api/users', requireSession, (req: AuthedRequest, res: Response) => {
    const q = String(req.query.q || '').trim().toLowerCase();
    const includeSandbox = req.query.includeSandbox === 'true';
    const pool = includeSandbox
      ? [...serverProfiles.values(), ...sandboxProfiles.values()]
      : Array.from(serverProfiles.values()).filter((u) => !u.isTestSandbox);
    const activeLiveHostIds = new Set(
      Array.from(liveStreams.values())
        .filter((s) => s.isLive)
        .map((s) => s.hostId)
    );
    const activeRoomHostIds = new Set(
      Array.from(roomsStore.values())
        .filter((r) => r.status === 'active')
        .map((r) => r.hostId)
    );
    const list = pool
      .filter((u) => {
        if (!q) return true;
        return (
          u.name.toLowerCase().includes(q) ||
          u.handle.toLowerCase().includes(q) ||
          u.id.toLowerCase().includes(q)
        );
      })
      .slice(0, 50)
      .map((u) => ({
        ...u,
        isLive: activeLiveHostIds.has(u.id),
        inActiveRoom: activeRoomHostIds.has(u.id),
      }));
    res.json({ users: list });
  });

  app.get('/api/profile', requireSession, (req: AuthedRequest, res: Response) => {
    const session = req.vmSession!;
    const profile = getOrCreateProfile(session.userId, session.username, session.avatar);
    const isLive = Array.from(liveStreams.values()).some((s) => s.isLive && s.hostId === session.userId);
    const inActiveRoom = Array.from(roomsStore.values()).some(
      (r) => r.status === 'active' && r.hostId === session.userId
    );
    res.json({ profile: { ...profile, isLive, inActiveRoom } });
  });

  app.get('/api/profile/:targetId', requireSession, (req: AuthedRequest, res: Response) => {
    const session = req.vmSession!;
    const targetId = String(req.params.targetId);
    const target = serverProfiles.get(targetId) || sandboxProfiles.get(targetId);
    if (!target) {
      res.status(404).json({ error: 'User profile not found' });
      return;
    }
    const isFollowing = followEdges.get(session.userId)?.has(targetId) || false;
    const isLive = Array.from(liveStreams.values()).some((s) => s.isLive && s.hostId === targetId);
    const inActiveRoom = Array.from(roomsStore.values()).some(
      (r) => r.status === 'active' && r.hostId === targetId
    );
    res.json({ profile: { ...target, isLive, inActiveRoom }, isFollowing });
  });

  app.post('/api/profile/media', requireSession, (req: AuthedRequest, res: Response) => {
    const uid = req.vmSession!.userId;
    const kind = req.body?.kind === 'cover' ? 'cover' : 'avatar';
    const rawBase64 = String(req.body?.imageBase64 || '').trim();
    const mimeType = String(req.body?.mimeType || 'image/jpeg').split(';')[0].trim().toLowerCase();
    const allowedMimes = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif']);
    if (!allowedMimes.has(mimeType)) {
      res.status(400).json({ error: 'Only JPG, PNG, WEBP, or GIF images are allowed' });
      return;
    }
    if (!rawBase64) {
      res.status(400).json({ error: 'Image payload is required' });
      return;
    }
    const stripped = rawBase64.includes(',') ? rawBase64.split(',')[1] : rawBase64;
    const buffer = Buffer.from(stripped, 'base64');
    if (buffer.length === 0 || buffer.length > 8 * 1024 * 1024) {
      res.status(400).json({ error: 'Image must be between 1 byte and 8 MB' });
      return;
    }
    const mediaId = `${kind}_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
    profileMediaBlobs.set(mediaId, { buffer, mimeType, ownerId: uid });
    if (mediaDir) {
      try {
        fs.mkdirSync(mediaDir, { recursive: true });
        fs.writeFileSync(path.join(mediaDir, `${mediaId}.bin`), buffer);
        fs.writeFileSync(
          path.join(mediaDir, `${mediaId}.json`),
          JSON.stringify({ mimeType, ownerId: uid })
        );
      } catch {
        // non-fatal disk write fallback
      }
    }
    res.status(201).json({
      mediaId,
      url: `/api/media/profile/${mediaId}`,
    });
  });

  app.get('/api/media/profile/:mediaId', (req: Request, res: Response) => {
    const mediaId = String(req.params.mediaId);
    let entry = profileMediaBlobs.get(mediaId);
    if (!entry && mediaDir && /^[a-zA-Z0-9_-]+$/.test(mediaId)) {
      const binPath = path.join(mediaDir, `${mediaId}.bin`);
      const metaPath = path.join(mediaDir, `${mediaId}.json`);
      if (fs.existsSync(binPath) && fs.existsSync(metaPath)) {
        try {
          const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8')) as {
            mimeType: string;
            ownerId: string;
          };
          const buffer = fs.readFileSync(binPath);
          entry = { buffer, mimeType: meta.mimeType, ownerId: meta.ownerId };
          profileMediaBlobs.set(mediaId, entry);
        } catch {
          // ignore corrupted file
        }
      }
    }
    if (!entry) {
      res.status(404).json({ error: 'Profile image not found' });
      return;
    }
    res.setHeader('Content-Type', entry.mimeType);
    res.setHeader('Content-Length', String(entry.buffer.length));
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.send(entry.buffer);
  });

  function handleProfileUpdate(req: AuthedRequest, res: Response, targetId: string) {
    const session = req.vmSession!;
    if (targetId !== session.userId) {
      res.status(403).json({ error: 'Forbidden: You can only edit your own profile' });
      return;
    }

    const existing = getOrCreateProfile(session.userId, session.username, session.avatar);
    const now = Date.now();
    const next: ServerUserProfile = { ...existing };

    // Display name 14-day cooldown
    if (typeof req.body?.name === 'string') {
      const nextName = req.body.name.trim().slice(0, 50);
      if (nextName && nextName !== existing.name) {
        if (existing.nameUpdatedAt && now - existing.nameUpdatedAt < DISPLAY_NAME_COOLDOWN_MS) {
          const nextAllowedAt = existing.nameUpdatedAt + DISPLAY_NAME_COOLDOWN_MS;
          res.status(429).json({
            error: `Display name can only be changed once every 14 days. Next change available on ${new Date(nextAllowedAt).toLocaleDateString()}.`,
            code: 'NAME_COOLDOWN',
            nextAllowedAt,
          });
          return;
        }
        if (existing.name && existing.name !== 'VidMate User') {
          next.nameUpdatedAt = now;
        }
        next.name = nextName;
      }
    }

    // Username / Handle 30-day cooldown + global uniqueness
    if (typeof req.body?.handle === 'string') {
      const rawHandle = req.body.handle.trim().replace(/^@+/, '');
      const normalized = `@${rawHandle.replace(/[^a-zA-Z0-9_]/g, '')}`.slice(0, 40);
      if (normalized.length < 3) {
        res.status(400).json({ error: 'Username must be at least 2 characters (letters, numbers, underscore).' });
        return;
      }
      if (normalized.toLowerCase() !== existing.handle.toLowerCase()) {
        if (existing.handleUpdatedAt && now - existing.handleUpdatedAt < HANDLE_COOLDOWN_MS) {
          const nextAllowedAt = existing.handleUpdatedAt + HANDLE_COOLDOWN_MS;
          res.status(429).json({
            error: `Username can only be changed once every 30 days. Next change available on ${new Date(nextAllowedAt).toLocaleDateString()}.`,
            code: 'HANDLE_COOLDOWN',
            nextAllowedAt,
          });
          return;
        }
        const currentOwner = reservedHandles.get(normalized.toLowerCase());
        if (currentOwner && currentOwner !== session.userId) {
          res.status(409).json({ error: 'Username is already taken. Choose a unique @username.' });
          return;
        }
        reservedHandles.delete(existing.handle.toLowerCase());
        reservedHandles.set(normalized.toLowerCase(), session.userId);
        next.handle = normalized;
        next.handleUpdatedAt = now;
      }
    }

    if (typeof req.body?.bio === 'string') next.bio = req.body.bio.slice(0, 240);
    if (typeof req.body?.avatar === 'string' && req.body.avatar) next.avatar = req.body.avatar.slice(0, 500);
    if (typeof req.body?.coverId === 'string') next.coverId = req.body.coverId.slice(0, 40);
    if (typeof req.body?.customCoverUrl === 'string') next.customCoverUrl = req.body.customCoverUrl.slice(0, 500);
    if (typeof req.body?.city === 'string') next.city = req.body.city.slice(0, 60);
    if (typeof req.body?.countryCode === 'string') next.countryCode = req.body.countryCode.slice(0, 8);
    if (typeof req.body?.gender === 'string') next.gender = req.body.gender.slice(0, 20);
    if (typeof req.body?.birthday === 'string') next.birthday = req.body.birthday.slice(0, 30);
    next.updatedAt = new Date().toISOString();

    if (sandboxProfiles.has(session.userId)) {
      sandboxProfiles.set(session.userId, next);
    } else {
      serverProfiles.set(session.userId, next);
    }

    session.username = next.name;
    session.avatar = next.avatar;

    // Keep live streams and party rooms synced when user updates display name / avatar
    roomsStore.forEach((r) => {
      if (r.hostId === session.userId) {
        r.hostName = next.name;
        r.hostAvatar = next.avatar;
      }
      r.members.forEach((m) => {
        if (m.id === session.userId) {
          m.name = next.name;
          m.avatar = next.avatar;
        }
      });
      r.seats.forEach((s) => {
        if (s.occupantId === session.userId) {
          s.occupantName = next.name;
          s.occupantAvatar = next.avatar;
        }
      });
    });
    liveStreams.forEach((s) => {
      if (s.hostId === session.userId) {
        s.hostName = next.name;
        s.hostAvatar = next.avatar;
      }
    });

    schedulePersist(true);
    broadcastRealtimeEvent('streams_updated', { hostId: session.userId });
    broadcastRealtimeEvent('rooms_updated', { hostId: session.userId });
    res.json({ profile: next });
  }

  app.put('/api/profile', requireSession, (req: AuthedRequest, res: Response) => {
    const requestedTarget = typeof req.body?.targetUserId === 'string' ? req.body.targetUserId : req.vmSession!.userId;
    handleProfileUpdate(req, res, requestedTarget);
  });

  app.put('/api/profile/:targetId', requireSession, (req: AuthedRequest, res: Response) => {
    handleProfileUpdate(req, res, String(req.params.targetId));
  });

  app.post('/api/follow/:targetId', requireSession, (req: AuthedRequest, res: Response) => {
    const session = req.vmSession!;
    const targetId = String(req.params.targetId);
    if (targetId === session.userId) {
      res.status(400).json({ error: 'Cannot follow your own account' });
      return;
    }
    const me = getOrCreateProfile(session.userId, session.username, session.avatar);
    const target = getOrCreateProfile(targetId, String(req.body?.targetName || 'VidMate Creator'));
    let myFollowing = followEdges.get(session.userId);
    if (!myFollowing) {
      myFollowing = new Set();
      followEdges.set(session.userId, myFollowing);
    }
    if (!myFollowing.has(targetId)) {
      myFollowing.add(targetId);
      let tFollowers = followersIndex.get(targetId);
      if (!tFollowers) {
        tFollowers = new Set();
        followersIndex.set(targetId, tFollowers);
      }
      tFollowers.add(session.userId);
      me.followingCount = myFollowing.size;
      target.followersCount = tFollowers.size;
    }
    res.json({
      ok: true,
      following: true,
      myFollowingCount: me.followingCount,
      targetFollowersCount: target.followersCount,
    });
  });

  app.delete('/api/follow/:targetId', requireSession, (req: AuthedRequest, res: Response) => {
    const session = req.vmSession!;
    const targetId = String(req.params.targetId);
    if (targetId === session.userId) {
      res.status(400).json({ error: 'Cannot unfollow your own account' });
      return;
    }
    const me = getOrCreateProfile(session.userId, session.username, session.avatar);
    const target = serverProfiles.get(targetId);
    const myFollowing = followEdges.get(session.userId);
    if (myFollowing?.has(targetId)) {
      myFollowing.delete(targetId);
      followersIndex.get(targetId)?.delete(session.userId);
      me.followingCount = myFollowing.size;
      if (target) {
        target.followersCount = followersIndex.get(targetId)?.size || 0;
      }
    }
    res.json({
      ok: true,
      following: false,
      myFollowingCount: me.followingCount,
      targetFollowersCount: target?.followersCount || 0,
    });
  });

  // ==========================================
  // INBOX, MESSAGE EDIT/DELETE, REPLY & VOICE AUDIO API
  // ==========================================
  app.get('/api/inbox', requireSession, (req: AuthedRequest, res: Response) => {
    const uid = req.vmSession!.userId;
    const threads = Array.from(inboxThreads.values())
      .filter((t) => t.participantIds.includes(uid))
      .map((t) => {
        const otherId = t.participantIds.find((p) => p !== uid) || uid;
        const otherProf = serverProfiles.get(otherId);
        return {
          id: t.id,
          targetUserId: otherId,
          participantIds: t.participantIds,
          name: otherProf?.name || 'VidMate User',
          handle: otherProf?.handle || '@user',
          avatar: otherProf?.avatar || DEFAULT_SVG_AVATAR,
          lastMessage: t.lastMessage,
          time: t.time,
          unread: t.unreadBy[uid] || 0,
          online: true,
          verified: Boolean(otherProf?.verified),
          messages: t.messages.map((m) => ({
            ...m,
            fromMe: m.senderId === uid,
          })),
        };
      });
    res.json({ threads });
  });

  app.post('/api/inbox/threads', requireSession, (req: AuthedRequest, res: Response) => {
    const uid = req.vmSession!.userId;
    const targetUserId = String(req.body?.targetUserId || '').trim();
    if (!targetUserId || targetUserId === uid) {
      res.status(400).json({ error: 'A different targetUserId is required to start a chat' });
      return;
    }
    const pair = [uid, targetUserId].sort() as [string, string];
    const threadId = `dm_${pair[0]}_${pair[1]}`.replace(/[^a-zA-Z0-9_-]/g, '_');
    let thread = inboxThreads.get(threadId);
    const targetProf = getOrCreateProfile(targetUserId, String(req.body?.targetName || 'VidMate User'), req.body?.targetAvatar);
    if (!thread) {
      thread = {
        id: threadId,
        participantIds: pair,
        lastMessage: 'Conversation started',
        time: 'Just now',
        unreadBy: { [uid]: 0, [targetUserId]: 0 },
        messages: [],
      };
      inboxThreads.set(threadId, thread);
    }
    res.status(201).json({
      thread: {
        id: thread.id,
        targetUserId,
        participantIds: thread.participantIds,
        name: targetProf.name,
        handle: targetProf.handle,
        avatar: targetProf.avatar,
        lastMessage: thread.lastMessage,
        time: thread.time,
        unread: 0,
        online: true,
        messages: thread.messages.map((m) => ({ ...m, fromMe: m.senderId === uid })),
      },
    });
  });

  app.post('/api/inbox/voice', requireSession, (req: AuthedRequest, res: Response) => {
    const uid = req.vmSession!.userId;
    const rawBase64 = String(req.body?.audioBase64 || '').trim();
    const mimeType = String(req.body?.mimeType || 'audio/webm').slice(0, 64);
    const durationSec = Math.max(1, Math.min(600, Number(req.body?.durationSec || 1)));
    if (!rawBase64) {
      res.status(400).json({ error: 'Audio payload is required' });
      return;
    }
    const stripped = rawBase64.includes(',') ? rawBase64.split(',')[1] : rawBase64;
    const buffer = Buffer.from(stripped, 'base64');
    if (buffer.length === 0 || buffer.length > 10 * 1024 * 1024) {
      res.status(400).json({ error: 'Voice note must be between 1 byte and 10 MB' });
      return;
    }
    const voiceId = `voice_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
    voiceBlobs.set(voiceId, { buffer, mimeType, senderId: uid });
    if (mediaDir) {
      try {
        fs.mkdirSync(mediaDir, { recursive: true });
        fs.writeFileSync(path.join(mediaDir, `${voiceId}.bin`), buffer);
        fs.writeFileSync(
          path.join(mediaDir, `${voiceId}.json`),
          JSON.stringify({ mimeType, senderId: uid })
        );
      } catch {
        // non-fatal
      }
    }
    res.status(201).json({
      voiceId,
      mediaUrl: `/api/media/voice/${voiceId}`,
      durationSec,
    });
  });

  app.get('/api/media/voice/:voiceId', (req: Request, res: Response) => {
    const voiceId = String(req.params.voiceId);
    let entry = voiceBlobs.get(voiceId);
    if (!entry && mediaDir && /^[a-zA-Z0-9_-]+$/.test(voiceId)) {
      const binPath = path.join(mediaDir, `${voiceId}.bin`);
      const metaPath = path.join(mediaDir, `${voiceId}.json`);
      if (fs.existsSync(binPath) && fs.existsSync(metaPath)) {
        try {
          const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8')) as {
            mimeType: string;
            senderId: string;
          };
          const buffer = fs.readFileSync(binPath);
          entry = { buffer, mimeType: meta.mimeType, senderId: meta.senderId };
          voiceBlobs.set(voiceId, entry);
        } catch {
          // ignore
        }
      }
    }
    if (!entry) {
      res.status(404).json({ error: 'Voice recording not found' });
      return;
    }
    res.setHeader('Content-Type', entry.mimeType);
    res.setHeader('Content-Length', String(entry.buffer.length));
    res.send(entry.buffer);
  });

  app.post('/api/inbox/:threadId/messages', requireSession, (req: AuthedRequest, res: Response) => {
    const uid = req.vmSession!.userId;
    const thread = inboxThreads.get(String(req.params.threadId));
    if (!thread || !thread.participantIds.includes(uid)) {
      res.status(404).json({ error: 'Conversation not found' });
      return;
    }
    const kind = (['text', 'image', 'video', 'voice', 'gift'].includes(req.body?.kind)
      ? req.body.kind
      : 'text') as ServerDirectMessage['kind'];
    const text = String(req.body?.text || '').trim().slice(0, 1000);
    if (!text) {
      res.status(400).json({ error: 'Message text is required' });
      return;
    }
    const msg: ServerDirectMessage = {
      id: `tm-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      senderId: uid,
      text,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      kind,
      mediaUrl: typeof req.body?.mediaUrl === 'string' ? req.body.mediaUrl.slice(0, 500) : undefined,
      durationSec: typeof req.body?.durationSec === 'number' ? req.body.durationSec : undefined,
      giftName: typeof req.body?.giftName === 'string' ? req.body.giftName.slice(0, 60) : undefined,
      replyToId: typeof req.body?.replyToId === 'string' ? req.body.replyToId.slice(0, 128) : undefined,
      replyToText: typeof req.body?.replyToText === 'string' ? req.body.replyToText.slice(0, 200) : undefined,
      replyToSender: typeof req.body?.replyToSender === 'string' ? req.body.replyToSender.slice(0, 50) : undefined,
    };
    thread.messages.push(msg);
    thread.lastMessage = kind === 'voice' ? `Voice note (${msg.durationSec || 0}s)` : text;
    thread.time = 'Just now';
    const otherId = thread.participantIds.find((p) => p !== uid);
    if (otherId) {
      thread.unreadBy[otherId] = (thread.unreadBy[otherId] || 0) + 1;
    }
    res.status(201).json({ message: { ...msg, fromMe: true } });
  });

  app.put('/api/inbox/:threadId/messages/:msgId', requireSession, (req: AuthedRequest, res: Response) => {
    const uid = req.vmSession!.userId;
    const thread = inboxThreads.get(String(req.params.threadId));
    if (!thread || !thread.participantIds.includes(uid)) {
      res.status(404).json({ error: 'Conversation not found' });
      return;
    }
    const msg = thread.messages.find((m) => m.id === req.params.msgId);
    if (!msg) {
      res.status(404).json({ error: 'Message not found' });
      return;
    }
    if (msg.senderId !== uid) {
      res.status(403).json({ error: 'Forbidden: You can only edit your own messages' });
      return;
    }
    if (msg.deleted) {
      res.status(400).json({ error: 'Cannot edit a deleted message' });
      return;
    }
    const text = String(req.body?.text || '').trim().slice(0, 1000);
    if (!text) {
      res.status(400).json({ error: 'Updated message text cannot be empty' });
      return;
    }
    msg.text = text;
    msg.edited = true;
    res.json({ message: { ...msg, fromMe: true } });
  });

  app.delete('/api/inbox/:threadId/messages/:msgId', requireSession, (req: AuthedRequest, res: Response) => {
    const uid = req.vmSession!.userId;
    const thread = inboxThreads.get(String(req.params.threadId));
    if (!thread || !thread.participantIds.includes(uid)) {
      res.status(404).json({ error: 'Conversation not found' });
      return;
    }
    const msg = thread.messages.find((m) => m.id === req.params.msgId);
    if (!msg) {
      res.status(404).json({ error: 'Message not found' });
      return;
    }
    if (msg.senderId !== uid) {
      res.status(403).json({ error: 'Forbidden: You can only delete your own messages' });
      return;
    }
    msg.deleted = true;
    msg.text = 'This message was deleted';
    msg.mediaUrl = undefined;
    res.json({ ok: true, message: { ...msg, fromMe: true } });
  });

  // ==========================================
  // VIDEOS FEED API
  // ==========================================
  app.get('/api/videos', (_req: Request, res: Response) => {
    const videos = Array.from(serverVideos.values()).reverse();
    res.json({ videos });
  });

  app.post('/api/videos', requireSession, (req: AuthedRequest, res: Response) => {
    const session = req.vmSession!;
    const prof = getOrCreateProfile(session.userId, session.username, session.avatar);
    const id = `vid-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
    const cat = req.body?.category;
    const category: 'Following' | 'For You' | 'Trending' =
      cat === 'Following' || cat === 'Trending' ? cat : 'For You';
    const video = {
      id,
      authorId: session.userId,
      handle: prof.handle,
      displayName: prof.name,
      avatar: prof.avatar,
      poster: String(req.body?.poster || prof.avatar).slice(0, 500),
      videoUrl: typeof req.body?.videoUrl === 'string' ? req.body.videoUrl.slice(0, 500) : undefined,
      caption: String(req.body?.caption || 'New VidMate clip').slice(0, 300),
      hashtags: String(req.body?.hashtags || '#VidMateLive').slice(0, 140),
      category,
      likes: 0,
      soundName: String(req.body?.soundName || `Original Sound — ${prof.name}`).slice(0, 80),
      createdAt: new Date().toISOString(),
    };
    serverVideos.set(id, video);
    prof.videosCount += 1;
    res.status(201).json({ video });
  });

  app.post('/api/videos/:id/like', requireSession, (req: AuthedRequest, res: Response) => {
    const video = serverVideos.get(String(req.params.id));
    if (!video) {
      res.status(404).json({ error: 'Video not found' });
      return;
    }
    video.likes += 1;
    res.json({ ok: true, likes: video.likes });
  });

  // ==========================================
  // NOTIFICATIONS, GIFTS & WALLET APIs (ZERO DEFAULT COINS)
  // ==========================================
  app.get('/api/notifications', requireSession, (req: AuthedRequest, res: Response) => {
    const list = serverNotifications.get(req.vmSession!.userId) || [];
    res.json({ notifications: list });
  });

  app.post('/api/notifications/read-all', requireSession, (req: AuthedRequest, res: Response) => {
    const list = serverNotifications.get(req.vmSession!.userId) || [];
    list.forEach((n) => {
      n.unread = false;
    });
    res.json({ ok: true });
  });

  app.get('/api/gifts', (_req: Request, res: Response) => {
    res.json({ gifts: giftCatalog });
  });

  app.post('/api/gifts/send', requireSession, (req: AuthedRequest, res: Response) => {
    const session = req.vmSession!;
    const gift = giftCatalog.find((g) => g.id === req.body?.giftId);
    const qty = Math.max(1, Math.min(99, Number(req.body?.count || 1)));
    if (!gift) {
      res.status(404).json({ error: 'Gift not found' });
      return;
    }
    const total = gift.price * qty;
    const wallet = getOrCreateWallet(session.userId);
    if (wallet.coins < total) {
      res.status(400).json({ error: 'Insufficient coins balance', coins: wallet.coins });
      return;
    }
    wallet.coins -= total;
    wallet.transactions.unshift({
      id: `tx-${Date.now()}`,
      title: `Sent ${gift.name} x${qty}`,
      amount: -total,
      type: 'gift',
      time: 'Just now',
    });
    res.json({ ok: true, coins: wallet.coins, spent: total });
  });

  app.get('/api/wallet', requireSession, (req: AuthedRequest, res: Response) => {
    const session = req.vmSession!;
    const wallet = ensureTestAccountCoins(session.userId, session.email);
    res.json({
      coins: wallet.coins,
      transactions: wallet.transactions,
      isTestAccount: Boolean(session.email && session.email.toLowerCase() === TEST_ACCOUNT_EMAIL),
    });
  });

  app.post('/api/wallet/topup', requireSession, (req: AuthedRequest, res: Response) => {
    const coins = Math.floor(Number(req.body?.coins || 0));
    if (!Number.isFinite(coins) || coins <= 0 || coins > 50000) {
      res.status(400).json({ error: 'Invalid coin package amount' });
      return;
    }
    const wallet = getOrCreateWallet(req.vmSession!.userId);
    wallet.coins += coins;
    const title = String(req.body?.title || `Top Up — ${coins} Coins`).slice(0, 80);
    const txType = req.body?.type === 'earn' ? 'earn' : 'topup';
    wallet.transactions.unshift({
      id: `tx-${Date.now()}`,
      title,
      amount: coins,
      type: txType,
      time: 'Just now',
    });
    res.json({ coins: wallet.coins, transactions: wallet.transactions });
  });

  app.post('/api/wallet/spend', requireSession, (req: AuthedRequest, res: Response) => {
    const amount = Math.floor(Number(req.body?.amount || 0));
    const title = String(req.body?.title || 'Purchase').slice(0, 80);
    if (!Number.isFinite(amount) || amount <= 0) {
      res.status(400).json({ error: 'Invalid spend amount' });
      return;
    }
    const wallet = getOrCreateWallet(req.vmSession!.userId);
    if (wallet.coins < amount) {
      res.status(400).json({ error: 'Insufficient coins balance', coins: wallet.coins });
      return;
    }
    wallet.coins -= amount;
    wallet.transactions.unshift({
      id: `tx-${Date.now()}`,
      title,
      amount: -amount,
      type: 'gift',
      time: 'Just now',
    });
    res.json({ ok: true, coins: wallet.coins, transactions: wallet.transactions });
  });

  // ==========================================
  // COIN-BASED GAMES CENTER API
  // ==========================================
  app.get('/api/games/history', requireSession, (req: AuthedRequest, res: Response) => {
    const rounds = gameHistoryStore.get(req.vmSession!.userId) || [];
    res.json({ rounds });
  });

  app.post('/api/games/play', requireSession, (req: AuthedRequest, res: Response) => {
    const session = req.vmSession!;
    const gameId = String(req.body?.gameId || '').trim();
    const bet = Math.floor(Number(req.body?.bet || 0));

    if (gameId !== 'dice' && gameId !== 'wheel' && gameId !== 'treasure') {
      res.status(400).json({ error: 'Invalid gameId (must be dice, wheel, or treasure)' });
      return;
    }
    if (!Number.isFinite(bet) || bet < 10 || bet > 100_000) {
      res.status(400).json({ error: 'Bet must be between 10 and 100,000 coins' });
      return;
    }

    const wallet = ensureTestAccountCoins(session.userId, session.email);
    if (wallet.coins < bet) {
      res.status(400).json({
        error: 'Insufficient coins balance to place this bet',
        coins: wallet.coins,
      });
      return;
    }

    wallet.coins -= bet;
    let round: ServerGameRound;
    const roundId = `gm-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
    const nowLabel = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    if (gameId === 'dice') {
      const choice = String(req.body?.choice || 'high');
      const d1 = crypto.randomInt(1, 7);
      const d2 = crypto.randomInt(1, 7);
      const total = d1 + d2;
      let multiplier = 0;
      if (choice === 'low' && total < 7) multiplier = 2;
      else if (choice === 'seven' && total === 7) multiplier = 5;
      else if (choice === 'high' && total > 7) multiplier = 2;

      const payout = Math.floor(bet * multiplier);
      wallet.coins += payout;
      const net = payout - bet;
      round = {
        id: roundId,
        gameId: 'dice',
        gameName: 'Royal Dice Arena',
        bet,
        multiplier,
        payout,
        net,
        won: payout > 0,
        dice: [d1, d2],
        summary: `Rolled ${d1} + ${d2} = ${total} (${choice.toUpperCase()})`,
        coinsAfter: wallet.coins,
        time: nowLabel,
      };
    } else if (gameId === 'wheel') {
      const wheelSegments = [
        { label: 'x0', mult: 0 },
        { label: 'x1.5', mult: 1.5 },
        { label: 'x0.5', mult: 0.5 },
        { label: 'x2', mult: 2 },
        { label: 'x0', mult: 0 },
        { label: 'x3', mult: 3 },
        { label: 'x1.5', mult: 1.5 },
        { label: 'x5', mult: 5 },
      ];
      const segIdx = crypto.randomInt(0, wheelSegments.length);
      const seg = wheelSegments[segIdx];
      const payout = Math.floor(bet * seg.mult);
      wallet.coins += payout;
      const net = payout - bet;
      round = {
        id: roundId,
        gameId: 'wheel',
        gameName: 'Crimson Wheel Spin',
        bet,
        multiplier: seg.mult,
        payout,
        net,
        won: payout > bet,
        segmentLabel: seg.label,
        summary: `Wheel landed on ${seg.label} (${payout.toLocaleString()} coins)`,
        coinsAfter: wallet.coins,
        time: nowLabel,
      };
    } else {
      const pickedIndex = Math.max(0, Math.min(2, Math.floor(Number(req.body?.pickedIndex ?? 0))));
      const pool = [0, 1.5, 3];
      for (let i = pool.length - 1; i > 0; i -= 1) {
        const j = crypto.randomInt(0, i + 1);
        [pool[i], pool[j]] = [pool[j], pool[i]];
      }
      const mult = pool[pickedIndex];
      const payout = Math.floor(bet * mult);
      wallet.coins += payout;
      const net = payout - bet;
      round = {
        id: roundId,
        gameId: 'treasure',
        gameName: 'Royal Treasure Flip',
        bet,
        multiplier: mult,
        payout,
        net,
        won: payout > 0,
        pickedIndex,
        revealedMultipliers: pool,
        summary: `Chest #${pickedIndex + 1} revealed x${mult} (${payout.toLocaleString()} coins)`,
        coinsAfter: wallet.coins,
        time: nowLabel,
      };
    }

    wallet.transactions.unshift({
      id: `tx-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      title: `${round.gameName} (${round.net >= 0 ? `+${round.net}` : round.net})`,
      amount: round.net,
      type: 'game',
      time: 'Just now',
    });
    if (wallet.transactions.length > 80) wallet.transactions.length = 80;

    const existingRounds = gameHistoryStore.get(session.userId) || [];
    existingRounds.unshift(round);
    if (existingRounds.length > 40) existingRounds.length = 40;
    gameHistoryStore.set(session.userId, existingRounds);

    recordAudit({
      userId: session.userId,
      role: session.role,
      action: `game:${gameId}`,
      resourceId: round.id,
      allowed: true,
    });

    res.json({ ok: true, round, coins: wallet.coins, transaction: wallet.transactions[0] });
  });

  app.get('/api/audit', requireSession, (req: AuthedRequest, res: Response) => {
    res.json({
      entries: auditLogs.filter((e) => e.userId === req.vmSession!.userId).slice(0, 40),
    });
  });

  // Flush durable state whenever wallet, inbox, videos, or games mutate
  app.use('/api', (req: Request, res: Response, next: NextFunction) => {
    if (req.method === 'POST' || req.method === 'PUT' || req.method === 'DELETE') {
      res.on('finish', () => {
        if (res.statusCode < 400) {
          schedulePersist();
        }
      });
    }
    next();
  });

  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    res.status(500).json({
      error: process.env.NODE_ENV === 'production' ? 'Internal server error' : err.message,
    });
  });

  (app as express.Express & { flushPersistence?: () => void }).flushPersistence = flushPersistedStateNow;

  return app;
}

async function startServer() {
  const defaultStorePath =
    process.env.DATA_STORE_PATH || path.resolve(__dirname, '.data/vidmate-store.json');
  const app = createApp({ persistencePath: defaultStorePath });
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

  const httpServer = app.listen(port, '0.0.0.0', () => {
    console.log(`VidMate LIVE server running on http://0.0.0.0:${port}`);
  });

  const shutdown = (signal: string) => {
    console.log(`Received ${signal}, shutting down VidMate LIVE server cleanly...`);
    (app as express.Express & { flushPersistence?: () => void }).flushPersistence?.();
    httpServer.close(() => {
      process.exit(0);
    });
    setTimeout(() => process.exit(0), 5000).unref();
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  startServer().catch((err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });
}
