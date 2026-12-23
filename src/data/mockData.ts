import {
  VideoPost,
  LiveStreamItem,
  RoomItem,
  RoomMember,
  RoomSeat,
  RoomMessage,
  GiftItem,
  CoinPackage,
  InboxThread,
  CallRecord,
  NotificationItem,
  WalletTransaction,
  UserProfile,
  ProfileCoverId,
  RoomBackgroundTheme,
} from '../types';

// Clean inline SVG avatar placeholder for new users without an uploaded photo (zero hardcoded person demo assets)
export const DEFAULT_AVATAR_SVG =
  "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 128 128'><defs><linearGradient id='g' x1='0' y1='0' x2='1' y2='1'><stop offset='0%' stop-color='%233d060e'/><stop offset='100%' stop-color='%230c0306'/></linearGradient></defs><rect width='128' height='128' rx='64' fill='url(%23g)'/><circle cx='64' cy='48' r='22' fill='%23F5B82E' fill-opacity='0.85'/><path d='M26 112c6-22 22-34 38-34s32 12 38 34' fill='%23E50914' fill-opacity='0.85'/></svg>";

export const PROFILE_COVERS: {
  id: ProfileCoverId;
  name: string;
  subtitle: string;
  gradientClass: string;
  accentHex: string;
  wingColor: 'crimson' | 'gold' | 'violet' | 'silver' | 'neon';
}[] = [
  {
    id: 'royal-red-gold',
    name: 'Royal Red & Gold',
    subtitle: 'Crimson Phoenix Wings & Gold Crown Aura',
    gradientClass: 'from-[#5a040c] via-[#1c0205] to-[#060204]',
    accentHex: '#FF2436',
    wingColor: 'crimson',
  },
  {
    id: 'black-golden-luxury',
    name: 'Black & Golden Luxury',
    subtitle: 'Obsidian Velvet & Imperial Gold Rays',
    gradientClass: 'from-[#3b2602] via-[#140d02] to-[#050301]',
    accentHex: '#F5B82E',
    wingColor: 'gold',
  },
  {
    id: 'royal-violet-purple',
    name: 'Royal Violet & Purple',
    subtitle: 'Amethyst Majesty & Luminous Wings',
    gradientClass: 'from-[#3d0a5e] via-[#180429] to-[#060208]',
    accentHex: '#A855F7',
    wingColor: 'violet',
  },
  {
    id: 'metallic-silver-red',
    name: 'Metallic Silver & Red',
    subtitle: 'Brushed Platinum & Neon Crimson Edge',
    gradientClass: 'from-[#323742] via-[#18070b] to-[#070204]',
    accentHex: '#E5E7EB',
    wingColor: 'silver',
  },
  {
    id: 'premium-dark-neon',
    name: 'Premium Dark Neon',
    subtitle: 'Midnight Cyber Crimson & Violet Pulse',
    gradientClass: 'from-[#420420] via-[#11031a] to-[#040108]',
    accentHex: '#EC4899',
    wingColor: 'neon',
  },
];

export const ROOM_BACKGROUNDS: {
  id: RoomBackgroundTheme;
  name: string;
  subtitle: string;
  gradientClass: string;
  glowColor: string;
  curtainColor: string;
}[] = [
  {
    id: 'Royal',
    name: 'Royal Crimson',
    subtitle: 'Velvet Red Stage & Gold Glow',
    gradientClass: 'from-[#3a040c] via-[#170308] to-[#050103]',
    glowColor: 'rgba(255,36,54,0.28)',
    curtainColor: '#7a0714',
  },
  {
    id: 'Luxury',
    name: 'Imperial Luxury',
    subtitle: 'Obsidian & 24K Gold Spotlight',
    gradientClass: 'from-[#382304] via-[#140c02] to-[#050301]',
    glowColor: 'rgba(245,184,46,0.26)',
    curtainColor: '#694106',
  },
  {
    id: 'Neon',
    name: 'Neon Cyber',
    subtitle: 'Electric Crimson & Violet Pulse',
    gradientClass: 'from-[#400534] via-[#160324] to-[#05010a]',
    glowColor: 'rgba(236,72,153,0.28)',
    curtainColor: '#6b0f56',
  },
  {
    id: 'Nature',
    name: 'Emerald Oasis',
    subtitle: 'Midnight Forest & Aurora Glow',
    gradientClass: 'from-[#063626] via-[#041711] to-[#020806]',
    glowColor: 'rgba(16,185,129,0.24)',
    curtainColor: '#0b523b',
  },
  {
    id: 'Galaxy',
    name: 'Galaxy Cosmic',
    subtitle: 'Deep Nebula & Violet Starlight',
    gradientClass: 'from-[#26074a] via-[#100324] to-[#04010c]',
    glowColor: 'rgba(168,85,247,0.30)',
    curtainColor: '#4c1d95',
  },
];

// Curated built-in audio synth presets for Party Room Music Player (no third-party YouTube URLs)
export const CURATED_ROOM_TRACKS: {
  id: string;
  title: string;
  artist: string;
  bpm: number;
  freqSequence: number[];
}[] = [
  {
    id: 'track-royal-lounge',
    title: 'Royal Velvet Lounge',
    artist: 'Alpha Party Audio Studio',
    bpm: 92,
    freqSequence: [261.63, 329.63, 392.0, 493.88],
  },
  {
    id: 'track-midnight-pulse',
    title: 'Midnight Neon Pulse',
    artist: 'Alpha Party Audio Studio',
    bpm: 118,
    freqSequence: [220.0, 261.63, 329.63, 440.0],
  },
  {
    id: 'track-golden-acoustic',
    title: 'Golden Hour Chill',
    artist: 'Alpha Party Audio Studio',
    bpm: 84,
    freqSequence: [293.66, 369.99, 440.0, 587.33],
  },
  {
    id: 'track-galaxy-ambient',
    title: 'Galaxy Starlight',
    artist: 'Alpha Party Audio Studio',
    bpm: 76,
    freqSequence: [196.0, 246.94, 293.66, 392.0],
  },
];

export const EMPTY_USER_PROFILE: UserProfile = {
  name: 'Alpha Party User',
  handle: '@alpha_user',
  id: '',
  bio: '',
  avatar: DEFAULT_AVATAR_SVG,
  coverId: 'royal-red-gold',
  countryCode: 'US',
  countryName: 'Global',
  countryFlag: '🌐',
  online: true,
  gender: 'Not set',
  birthday: 'Not set',
  city: '',
  videosCount: 0,
  followersDisplay: '0',
  followersCount: 0,
  followingCount: 0,
  likesDisplay: '0',
  visitorsCount: 0,
  profilePoints: 0,
  wealthLevel: 0,
  charmLevel: 0,
  vipLevel: 0,
  level: 0,
  equippedFrame: '',
  verified: false,
  followingMe: false,
  badges: [],
  giftCollection: [],
};

// Backwards-compatible alias initialized cleanly to zero stats (zero fake user records)
export const INITIAL_USER: UserProfile = EMPTY_USER_PROFILE;

// Zero fake/demo records across Feeds, Live, Rooms, Inbox, Calls, Notifications, and Transactions
export const INITIAL_VIDEOS: VideoPost[] = [];
export const LIVE_STREAMS: LiveStreamItem[] = [];
export const ROOMS_DATA: RoomItem[] = [];
export const INITIAL_ROOM_MEMBERS: RoomMember[] = [];
export const INITIAL_ROOM_SEATS: RoomSeat[] = [];
export const INITIAL_ROOM_MESSAGES: RoomMessage[] = [];
export const INITIAL_THREADS: InboxThread[] = [];
export const INITIAL_CALL_HISTORY: CallRecord[] = [];
export const INITIAL_NOTIFICATIONS: NotificationItem[] = [];
export const INITIAL_TRANSACTIONS: WalletTransaction[] = [];

export function createDefaultRoomSeats(host: {
  id: string;
  name: string;
  avatar: string;
  level: number;
  vipLevel: number;
}): RoomSeat[] {
  const seats: RoomSeat[] = [
    {
      seatNumber: 1,
      roleLabel: 'Host',
      occupantId: host.id,
      occupantName: host.name,
      occupantAvatar: host.avatar || DEFAULT_AVATAR_SVG,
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

export const STORE_GIFTS: GiftItem[] = [
  {
    id: 'g-rose',
    name: 'Rose',
    price: 10,
    art: 'rose',
    category: 'Gifts',
    description: 'Royal crimson rose bloom with sparkling petals.',
    effectLabel: 'Sent Rose 🌹',
  },
  {
    id: 'g-car',
    name: 'Sports Car',
    price: 2999,
    art: 'car',
    category: 'Entry',
    description: 'Flame-red hypercar entrance across the live stage.',
    effectLabel: 'Arrived in Crimson Supercar 🏎️',
  },
  {
    id: 'g-castle',
    name: 'Magic Castle',
    price: 9999,
    art: 'castle',
    category: 'Gifts',
    description: 'Royal enchanted palace burst with golden fireworks.',
    effectLabel: 'Summoned Magic Castle 🏰',
  },
  {
    id: 'g-wings',
    name: 'Angel Wings',
    price: 18888,
    art: 'wings',
    category: 'VIP',
    description: 'Luminous neon crimson & amethyst wings aura.',
    effectLabel: 'Unleashed Angel Wings 🪽',
  },
  {
    id: 'g-lion',
    name: 'Golden Lion',
    price: 2999,
    art: 'lion',
    category: 'Gifts',
    description: 'Fierce golden lion crest roar across the arena.',
    effectLabel: 'Roared Golden Lion 🦁',
  },
  {
    id: 'g-heart',
    name: 'Crystal Heart',
    price: 1299,
    art: 'heart',
    category: 'Frames',
    description: 'Faceted sapphire-violet crystal heart frame aura.',
    effectLabel: 'Gifted Crystal Heart 💜',
  },
  {
    id: 'g-box',
    name: 'Mystery Box',
    price: 1299,
    art: 'box',
    category: 'Gifts',
    description: 'Surprise royal treasure chest with random bonus.',
    effectLabel: 'Opened Mystery Box 🎁',
  },
];

export const COIN_PACKAGES: CoinPackage[] = [
  { id: 'cp1', coins: 100, label: '100 Coins', price: '$0.99' },
  { id: 'cp2', coins: 520, label: '520 Coins', price: '$4.99', bonus: '+20 Bonus' },
  { id: 'cp3', coins: 1100, label: '1,100 Coins', price: '$9.99', bonus: '+100 Bonus' },
  { id: 'cp4', coins: 5600, label: '5,600 Coins', price: '$49.99', bonus: '+600 VIP Bonus' },
];
