export type ScreenId =
  | 'splash'
  | 'login'
  | 'register'
  | 'home'
  | 'live'
  | 'guest'
  | 'rooms'
  | 'pk'
  | 'discover'
  | 'create'
  | 'inbox'
  | 'notifications'
  | 'profile'
  | 'store'
  | 'gifts'
  | 'wallet'
  | 'vip'
  | 'settings';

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

export type RoomRole = 'host' | 'co-host' | 'admin' | 'moderator' | 'guest';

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

export interface VideoPost {
  id: string;
  handle: string;
  displayName: string;
  verified: boolean;
  avatar: string;
  poster: string;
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
  category: 'Popular' | 'PK' | 'Audio' | 'Battle';
  title: string;
  isPk?: boolean;
  level: number;
  vipLevel: number;
}

export interface RoomItem {
  id: string;
  roomCode: string;
  title: string;
  members: number;
  category: 'Popular' | 'Party' | 'Chat' | 'PK';
  roomType: RoomCategoryType;
  emblem: 'mic' | 'heart' | 'quill' | 'gaming';
  hostName: string;
  hostAvatar: string;
  hostLevel: number;
  topic: string;
  announcement: string;
  privacy: 'Public' | 'Private' | 'Friends Only';
  password?: string;
  entryApproval: boolean;
  chatEnabled: boolean;
  giftsEnabled: boolean;
  seatRequestsEnabled: boolean;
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
  fromMe: boolean;
  text: string;
  time: string;
  kind?: 'text' | 'image' | 'video' | 'voice' | 'gift';
  mediaUrl?: string;
  durationSec?: number;
  giftName?: string;
}

export interface InboxThread {
  id: string;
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
  type: 'topup' | 'gift' | 'earn' | 'withdraw' | 'call';
  time: string;
}

export interface UserProfile {
  name: string;
  handle: string;
  id: string;
  bio: string;
  avatar: string;
  coverId: ProfileCoverId;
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
  followingMe?: boolean;
  badges: string[];
}
