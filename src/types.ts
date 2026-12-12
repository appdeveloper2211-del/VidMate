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
  | 'games';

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
