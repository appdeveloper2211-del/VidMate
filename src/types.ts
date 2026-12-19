export type ScreenId =
  | 'splash'
  | 'login'
  | 'register'
  | 'home'
  | 'live'
  | 'guest'
  | 'rooms'
  | 'discover'
  | 'create'
  | 'inbox'
  | 'notifications'
  | 'profile'
  | 'store'
  | 'gifts'
  | 'wallet'
  | 'vip'
  | 'settings'
  | 'games'
  | 'admin'
  | 'cp'
  | 'genc';

export type AppThemeId =
  | 'royal-red'
  | 'ocean-blue'
  | 'royal-purple'
  | 'black-gold'
  | 'emerald-green'
  | 'neon-pink'
  | 'cyber-cyan'
  | 'silver-white'
  | 'sunset-orange'
  | 'midnight-dark';

export type AccountStatus = 'active' | 'banned' | 'suspended' | 'frozen' | 'held';

export interface PublicAppSettings {
  globalTheme: AppThemeId;
  allowPersonalThemes: boolean;
  storeEnabled: boolean;
  giftsEnabled: boolean;
  gamesEnabled: boolean;
  liveEnabled: boolean;
  roomsEnabled: boolean;
  maintenanceMode: boolean;
  updatedAt: string;
  updatedBy: string;
}

export interface StoreCatalogItem {
  id: string;
  type: 'coin_package' | 'vip_package' | 'frame' | 'entry';
  name: string;
  coins?: number;
  label?: string;
  priceLabel?: string;
  bonus?: string;
  coinPrice?: number;
  vipLevel?: number;
  art?: GiftArtId | string;
  description: string;
  effectLabel?: string;
  enabled: boolean;
}

export interface ReportRecord {
  id: string;
  reporterUid: string;
  reporterName: string;
  targetType: 'room' | 'live' | 'user' | 'video';
  targetId: string;
  reason: string;
  status: 'open' | 'reviewed' | 'dismissed';
  resolutionNote?: string;
  resolvedBy?: string;
  resolvedAt?: string;
  createdAt: string;
}

export interface AdminUserRecord {
  id: string;
  uid: string;
  email?: string;
  name: string;
  handle: string;
  bio: string;
  avatar: string;
  coverId: string;
  countryCode: string;
  city: string;
  vipLevel: number;
  level: number;
  coins: number;
  followersCount: number;
  followingCount: number;
  verified: boolean;
  isLive?: boolean;
  inActiveRoom?: boolean;
  accountStatus: AccountStatus;
  statusReason?: string;
  suspendedUntil?: number;
  adminNotes?: string;
  equippedFrame?: string;
  entryEffect?: string;
  personalTheme?: AppThemeId;
  vipHistory?: Array<{
    id: string;
    vipLevel: number;
    level: number;
    frame?: string;
    entryEffect?: string;
    reason: string;
    adminEmail: string;
    timestamp: string;
  }>;
  source?: 'backend' | 'firestore' | 'merged';
  updatedAt: string;
}

export interface AdminWalletTransaction {
  id: string;
  userId: string;
  targetName: string;
  mode: 'add' | 'deduct';
  amount: number;
  balanceBefore: number;
  balanceAfter: number;
  reason: string;
  idempotencyKey?: string;
  adminUid?: string;
  adminEmail: string;
  createdAt: string;
}

export interface AdminNotificationBroadcast {
  id: string;
  targetMode: 'all' | 'vip' | 'uids';
  minVipLevel?: number;
  targetUids?: string[];
  title: string;
  message: string;
  sentCount: number;
  sentBy: string;
  createdAt: string;
}

export interface AdminAuditEntry {
  id: string;
  actorUid: string;
  actorEmail: string;
  action: string;
  targetId?: string;
  allowed: boolean;
  details?: string;
  timestamp: string;
}

export interface AdminDashboardData {
  metrics: {
    totalUsers: number;
    activeUsers: number;
    activeLiveStreams: number;
    activeRooms: number;
    totalCoinsCirculation: number;
    transactionCount: number;
    openReportsCount: number;
    totalReportsCount: number;
  };
  health: {
    ok: boolean;
    firebaseAdminReady: boolean;
    agoraConfigured: boolean;
    persistenceConfigured: boolean;
    sseConnectedClients: number;
  };
  settings: PublicAppSettings;
  recentAdminEvents: AdminAuditEntry[];
  recentSystemEvents: Array<{
    id: string;
    userId: string;
    role: string;
    action: string;
    resourceId?: string;
    allowed: boolean;
    reason?: string;
    timestamp: string;
  }>;
}

export type GiftArtId =
  | 'rose'
  | 'car'
  | 'castle'
  | 'wings'
  | 'lion'
  | 'heart'
  | 'box';

export type ProfileCoverId =
  | 'royal-red-gold'
  | 'black-golden-luxury'
  | 'royal-violet-purple'
  | 'metallic-silver-red'
  | 'premium-dark-neon';

export type RoomCategoryType =
  | 'Audio Room'
  | 'Party Room'
  | 'Music Room'
  | 'Gaming Room'
  | 'Video Room'
  | 'Private Room'
  | 'Public Room';

export type RoomRole = 'host' | 'co-host' | 'admin' | 'moderator' | 'participant' | 'viewer';

export interface RoomSeat {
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

export interface RoomMember {
  id: string;
  name: string;
  avatar: string;
  level: number;
  vipLevel: number;
  role: RoomRole;
  muted: boolean;
  banned?: boolean;
  seatNumber?: number;
}

export interface RoomMessage {
  id: string;
  user: string;
  badge?: string;
  text: string;
  type: 'chat' | 'gift' | 'system' | 'announcement';
}

export type RoomBackgroundTheme = 'Royal' | 'Luxury' | 'Neon' | 'Nature' | 'Galaxy';

export type LudoColor = 'red' | 'green' | 'yellow' | 'blue';

export interface LudoToken {
  id: number;
  progress: number; // -1 = home yard, 0..55 = track, 56 = finished center
}

export interface LudoPlayerState {
  color: LudoColor;
  name: string;
  uid?: string;
  tokens: LudoToken[];
}

export interface LudoGameState {
  active: boolean;
  status: 'waiting' | 'playing' | 'finished';
  currentTurnIndex: number;
  diceValue: number | null;
  rolledThisTurn: boolean;
  winner?: string;
  lastEvent?: string;
  players: LudoPlayerState[];
}

export interface VideoPost {
  id: string;
  authorId?: string;
  handle: string;
  displayName: string;
  verified: boolean;
  avatar: string;
  poster: string;
  videoUrl?: string;
  posterCropClass?: string;
  caption: string;
  hashtags: string;
  likes: number;
  likesDisplay: string;
  commentsDisplay: string;
  sharesDisplay: string;
  viewsDisplay: string;
  category: 'Following' | 'For You' | 'Trending';
  soundName: string;
  likedByMe?: boolean;
  savedByMe?: boolean;
  watchedByMe?: boolean;
}

export interface LiveStreamItem {
  id: string;
  hostName: string;
  hostId: string;
  avatar: string;
  thumbnail: string;
  viewers: string;
  viewerCount?: number;
  category: 'Following' | 'Popular';
  title: string;
  level: number;
  vipLevel: number;
  channelName?: string;
  isLive?: boolean;
}

export interface RoomItem {
  id: string;
  roomCode: string;
  title: string;
  members: number;
  category: 'Popular' | 'Party' | 'Chat' | 'Music' | 'Gaming';
  roomType: RoomCategoryType;
  emblem: 'mic' | 'heart' | 'quill' | 'gaming';
  hostId?: string;
  hostName: string;
  hostAvatar: string;
  hostLevel: number;
  vipLevel?: number;
  topic: string;
  announcement: string;
  privacy: 'Public' | 'Private' | 'Friends Only';
  password?: string;
  entryApproval: boolean;
  chatEnabled: boolean;
  giftsEnabled: boolean;
  seatRequestsEnabled: boolean;
  backgroundTheme?: RoomBackgroundTheme;
  backgroundUrl?: string;
  ludoEnabled?: boolean;
}

export interface GiftItem {
  id: string;
  name: string;
  price: number;
  art: GiftArtId;
  category: 'Gifts' | 'Frames' | 'Entry' | 'VIP';
  description: string;
  effectLabel: string;
}

export interface CoinPackage {
  id: string;
  coins: number;
  label: string;
  price: string;
  bonus?: string;
}

export interface ChatMessage {
  id: string;
  user: string;
  text: string;
  badge?: string;
  isGift?: boolean;
  giftCombo?: number;
}

export interface DirectMessage {
  id: string;
  senderId?: string;
  fromMe: boolean;
  text: string;
  time: string;
  kind?: 'text' | 'image' | 'video' | 'voice' | 'gift';
  mediaUrl?: string;
  durationSec?: number;
  giftName?: string;
  edited?: boolean;
  deleted?: boolean;
  replyToId?: string;
  replyToText?: string;
  replyToSender?: string;
}

export interface InboxThread {
  id: string;
  participantIds?: string[];
  targetUserId?: string;
  name: string;
  handle: string;
  avatar: string;
  lastMessage: string;
  time: string;
  unread: number;
  online: boolean;
  verified?: boolean;
  isRequest?: boolean;
  blocked?: boolean;
  messages: DirectMessage[];
}

export interface CallRecord {
  id: string;
  name: string;
  avatar: string;
  type: 'audio' | 'video';
  direction: 'incoming' | 'outgoing' | 'missed';
  duration: string;
  time: string;
  pointsDeducted?: number;
}

export interface NotificationItem {
  id: string;
  type:
    | 'like'
    | 'follow'
    | 'comment'
    | 'gift'
    | 'live'
    | 'room'
    | 'friend'
    | 'vip'
    | 'level'
    | 'ranking'
    | 'system';
  actor: string;
  avatar?: string;
  text: string;
  senderMeta?: string;
  time: string;
  unread: boolean;
  actionLabel?: string;
}

export interface WalletTransaction {
  id: string;
  title: string;
  amount: number;
  type: 'topup' | 'gift' | 'earn' | 'withdraw' | 'call' | 'game';
  time: string;
}

export type GameId = 'dice' | 'wheel' | 'treasure';

export interface GameRoundResult {
  id: string;
  gameId: GameId;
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

export interface UserProfile {
  uid?: string;
  name: string;
  handle: string;
  id: string;
  bio: string;
  avatar: string;
  coverId: ProfileCoverId;
  customCoverUrl?: string;
  countryCode: string;
  countryName: string;
  countryFlag: string;
  online: boolean;
  gender: string;
  birthday: string;
  city: string;
  videosCount: number;
  followersDisplay: string;
  followersCount: number;
  followingCount: number;
  likesDisplay: string;
  visitorsCount: number;
  profilePoints: number;
  wealthLevel: number;
  charmLevel: number;
  vipLevel: number;
  level: number;
  equippedFrame: string;
  entryEffect?: string;
  personalTheme?: AppThemeId;
  accountStatus?: AccountStatus;
  verified: boolean;
  isLive?: boolean;
  inActiveRoom?: boolean;
  followingMe?: boolean;
  badges: string[];
  giftCollection?: { name: string; art: GiftArtId; count: number }[];
  nameUpdatedAt?: number;
  handleUpdatedAt?: number;
}

export type MinimizedSession =
  | {
      kind: 'room';
      room: RoomItem;
      role: RoomRole;
      channelName: string;
    }
  | {
      kind: 'live';
      stream: LiveStreamItem;
      isOwnBroadcast: boolean;
    };

// ==========================================
// SEPARATE CP & GENC PROGRAM TYPES
// ==========================================
export type ProgramStatus = 'pending' | 'active' | 'disabled' | 'suspended' | 'rejected';

export interface CpProfile {
  id: string;
  userId: string;
  name: string;
  email: string;
  code: string;
  status: ProgramStatus;
  assignedAgencyIds: string[];
  managedUserIds: string[];
  representativeName?: string;
  representativeContact?: string;
  notes?: string;
  totalRecordedAmount: number;
  createdAt: string;
  updatedAt: string;
}

export interface CpApplication {
  id: string;
  userId: string;
  name: string;
  email: string;
  representativeName?: string;
  representativeContact?: string;
  note: string;
  status: 'pending' | 'approved' | 'rejected';
  reviewNote?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  createdAt: string;
}

export interface CpCommissionRecord {
  id: string;
  cpId: string;
  cpName: string;
  amount: number;
  currency: 'COINS' | 'USD';
  status: 'pending_confirmation' | 'recorded';
  reference?: string;
  note: string;
  createdBy: string;
  createdAt: string;
}

export interface CpAuditEntry {
  id: string;
  actorUid: string;
  actorEmail?: string;
  action: string;
  targetId?: string;
  allowed: boolean;
  details?: string;
  timestamp: string;
}

export interface CpDashboardData {
  scope: 'all' | 'own';
  profile: CpProfile | null;
  profiles: CpProfile[];
  applications: CpApplication[];
  commissions: CpCommissionRecord[];
  assignedAgencies: GenCAgencySummary[];
  metrics: {
    totalProfiles: number;
    activeProfiles: number;
    pendingApplications: number;
    assignedAgenciesCount: number;
    managedUsersCount: number;
    totalRecordedAmount: number;
  };
  auditLogs: CpAuditEntry[];
}

export interface GenCProfile {
  id: string;
  userId: string;
  name: string;
  email: string;
  code: string;
  status: ProgramStatus;
  assignedAgencyIds: string[];
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface GenCApplication {
  id: string;
  userId: string;
  name: string;
  email: string;
  region?: string;
  note: string;
  status: 'pending' | 'approved' | 'rejected';
  reviewNote?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  createdAt: string;
}

export interface GenCAgencySummary {
  id: string;
  agencyCode: string;
  name: string;
  logoUrl?: string;
  ownerUid: string;
  ownerName: string;
  region: string;
  status: ProgramStatus;
  memberCount: number;
  hostsCount: number;
  activeRoomsCount: number;
  performanceScore: number;
  monthlyPoints: number;
  assignedGenCId?: string;
  assignedCpId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface GenCAgencyRecord extends GenCAgencySummary {
  representativeName?: string;
  representativeContact?: string;
  notes?: string;
}

export interface GenCAuditEntry {
  id: string;
  actorUid: string;
  actorEmail?: string;
  action: string;
  targetId?: string;
  allowed: boolean;
  details?: string;
  timestamp: string;
}

export interface GenCDashboardData {
  scope: 'all' | 'own';
  profile: GenCProfile | null;
  profiles: GenCProfile[];
  applications: GenCApplication[];
  agencies: GenCAgencyRecord[];
  metrics: {
    totalProfiles: number;
    activeProfiles: number;
    pendingApplications: number;
    totalAgencies: number;
    activeAgencies: number;
    totalHosts: number;
    totalMembers: number;
    totalActiveRooms: number;
  };
  auditLogs: GenCAuditEntry[];
}

export interface UserProgramRoles {
  isAdmin: boolean;
  cp: { id: string; code: string; status: ProgramStatus } | null;
  genc: { id: string; code: string; status: ProgramStatus } | null;
  cpApplicationStatus?: 'pending' | 'approved' | 'rejected' | null;
  gencApplicationStatus?: 'pending' | 'approved' | 'rejected' | null;
}

