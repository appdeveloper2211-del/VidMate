import React, { useEffect, useRef, useState } from 'react';
import {
  Search,
  Flame,
  Users,
  Heart,
  Share2,
  Mic,
  MicOff,
  Video as VideoIcon,
  VideoOff,
  RefreshCw,
  MoreHorizontal,
  Sparkles,
  AudioWaveform,
  Crown,
  Gift,
  Smile,
  Flag,
  Ban,
  Shield,
  X,
  Radio,
  BarChart3,
  UserPlus,
  UserMinus,
  VolumeX,
  Sliders,
  Check,
  Wand2,
} from 'lucide-react';
import { GiftItem, LiveStreamItem, ScreenId, UserProfile } from '../types';
import { LIVE_STREAMS, PORTRAITS, STORE_GIFTS } from '../data/mockData';
import {
  CoinIcon,
  GiftArtwork,
  SilkBackdrop,
  VerifiedBadge,
  VidMateLogo,
} from '../components/VidMateBrand';
import {
  CoHostGrants,
  createBackendSession,
  createOwnLiveStream,
  dispatchLiveAction,
  SystemRole,
} from '../services/permissionsApi';

interface LiveVideoModuleProps {
  user: UserProfile;
  coins: number;
  onSpendCoins: (gift: GiftItem, count?: number) => boolean;
  onNavigate: (screen: ScreenId) => void;
}

interface ExtendedLiveStream extends LiveStreamItem {
  feedBucket: 'Following' | 'Popular';
  backendStreamId: string;
  bio: string;
  followersDisplay: string;
}

const VIDEO_LIVE_STREAMS: ExtendedLiveStream[] = [
  {
    ...LIVE_STREAMS[0],
    id: 'lv1',
    backendStreamId: 'stream-sania',
    hostId: '10293847',
    feedBucket: 'Following',
    bio: 'Singer & Live Host ❤️ Daily royal evening streams & fan Q&A.',
    followersDisplay: '1.2M',
  },
  {
    ...LIVE_STREAMS[1],
    id: 'lv2',
    backendStreamId: 'stream-ayesha',
    hostId: '7741209',
    feedBucket: 'Popular',
    title: 'Midnight Glam & Q&A ✨',
    bio: 'Lifestyle & Glam creator sharing late-night beauty & music.',
    followersDisplay: '842K',
  },
  {
    ...LIVE_STREAMS[2],
    id: 'lv3',
    backendStreamId: 'stream-ali',
    hostId: '4491021',
    feedBucket: 'Popular',
    title: 'Pro Studio Beats & Live Talk 🔥',
    isPk: false,
    bio: 'Music producer live from Karachi studio.',
    followersDisplay: '615K',
  },
  {
    ...LIVE_STREAMS[3],
    id: 'lv4',
    backendStreamId: 'stream-mehak',
    hostId: '5512890',
    feedBucket: 'Following',
    title: 'Acoustic Night & Live Requests 🎵',
    bio: 'Acoustic covers & cozy late-night chats.',
    followersDisplay: '490K',
  },
];

const BEAUTY_FILTERS = [
  { id: 'Natural', label: 'Natural', css: 'contrast-100 saturate-100' },
  { id: 'Glow', label: 'Glow', css: 'brightness-110 saturate-125 contrast-105' },
  { id: 'Cinema', label: 'Cinema', css: 'contrast-125 saturate-90 sepia-[0.12]' },
  { id: 'Vintage', label: 'Vintage', css: 'sepia-[0.35] contrast-105 brightness-95' },
  { id: 'Cute', label: 'Cute', css: 'brightness-110 saturate-140 hue-rotate-[-8deg]' },
  { id: 'Neon', label: 'Neon', css: 'saturate-150 contrast-115 hue-rotate-[14deg]' },
  { id: 'Butterfly', label: 'Butterfly', css: 'brightness-105 saturate-135 contrast-105' },
] as const;

const VIDEO_EFFECTS = [
  'None',
  'Studio Ring',
  'Neon Pulse',
  'Royal Crimson',
  'Sparkle',
] as const;

const VOICE_CHANGER_PRESETS = [
  'Original',
  'Girl Voice',
  'Boy Voice',
  'Robot',
  'Funny Cartoon',
  'Monster',
] as const;

const COVER_THEMES = ['Crimson Studio', 'Golden Glow', 'Neon Pulse'] as const;

export const LiveVideoScreen: React.FC<LiveVideoModuleProps> = ({
  user,
  coins,
  onSpendCoins,
  onNavigate,
}) => {
  const [categoryTab, setCategoryTab] = useState<'Following' | 'Popular'>('Popular');
  const [activeStream, setActiveStream] = useState<ExtendedLiveStream | null>(null);
  const [ownStream, setOwnStream] = useState<ExtendedLiveStream | null>(null);

  // Server-synced Role State (enforced on backend + UI separation)
  const [sessionRole, setSessionRole] = useState<SystemRole>('VIEWER');
  const [coHostGrants, setCoHostGrants] = useState<CoHostGrants>({
    canManageMics: true,
    canManageGuests: true,
    canModerateChat: true,
    canEditTitle: false,
  });
  const [guestApproved, setGuestApproved] = useState(false);
  const [showRoleModal, setShowRoleModal] = useState(false);

  // Start Host Live Broadcast (creates real server stream + HOST session)
  const handleStartBroadcast = async () => {
    await createBackendSession({
      userId: user.id,
      username: user.name,
      role: 'HOST',
      guestApproved: true,
    }).catch(() => {});

    let backendStreamId = 'stream-sania';
    try {
      const created = await createOwnLiveStream(`${user.name} Live ❤️`, 'Crimson Studio');
      if (created?.id) backendStreamId = created.id;
    } catch {
      // ignore if offline
    }

    const hostStream: ExtendedLiveStream = {
      id: `own-${Date.now()}`,
      backendStreamId,
      hostId: user.id,
      hostName: user.name,
      avatar: user.avatar,
      thumbnail: user.avatar,
      viewers: '1.2K',
      category: 'Popular',
      feedBucket: 'Popular',
      title: `${user.name}'s Royal Live ❤️`,
      level: user.level,
      vipLevel: user.vipLevel,
      bio: user.bio,
      followersDisplay: user.followersDisplay,
    };

    setSessionRole('HOST');
    setGuestApproved(true);
    setOwnStream(hostStream);
    setActiveStream(hostStream);
  };

  // Watch another person's broadcast (defaults to clean VIEWER session unless testing another role)
  const handleWatchStream = async (
    stream: ExtendedLiveStream,
    overrideRole?: SystemRole
  ) => {
    const targetRole: SystemRole = overrideRole || 'VIEWER';
    await createBackendSession({
      userId: targetRole === 'HOST' ? stream.hostId : `viewer-${user.id}`,
      username: user.name,
      role: targetRole,
      coHostGrants,
      guestApproved: targetRole === 'GUEST' ? guestApproved : false,
    }).catch(() => {});

    setSessionRole(targetRole);
    setOwnStream(null);
    setActiveStream(stream);
  };

  if (activeStream) {
    return (
      <VideoLiveStage
        stream={activeStream}
        isOwnBroadcast={Boolean(ownStream && ownStream.id === activeStream.id)}
        user={user}
        coins={coins}
        sessionRole={sessionRole}
        coHostGrants={coHostGrants}
        guestApproved={guestApproved}
        onGuestApprovedChange={setGuestApproved}
        onRoleChange={async (nextRole, nextGrants, nextGuestApproved) => {
          setSessionRole(nextRole);
          if (nextGrants) setCoHostGrants(nextGrants);
          if (typeof nextGuestApproved === 'boolean') setGuestApproved(nextGuestApproved);
          await createBackendSession({
            userId: `u-${user.id}`,
            username: user.name,
            role: nextRole,
            coHostGrants: nextGrants || coHostGrants,
            guestApproved:
              typeof nextGuestApproved === 'boolean' ? nextGuestApproved : guestApproved,
          }).catch(() => {});
        }}
        onExit={() => {
          setActiveStream(null);
          setOwnStream(null);
        }}
        onSpendCoins={onSpendCoins}
        onNavigate={onNavigate}
      />
    );
  }

  const visibleStreams = VIDEO_LIVE_STREAMS.filter(
    (s) => s.feedBucket === categoryTab || categoryTab === 'Popular'
  );

  return (
    <div className="relative flex-1 flex flex-col bg-[#060204] overflow-hidden">
      {/* VIDEO LIVE ONLY HEADER — Strictly Following | Popular | Go Live + Search (NO Rooms/Guest tabs) */}
      <header className="px-4 pt-3 pb-2 flex items-center justify-between gap-2 border-b border-[#ff3a4a]/20">
        <button
          type="button"
          onClick={() => void handleStartBroadcast()}
          className="px-3 py-1.5 rounded-full vm-gloss-red text-[11px] font-extrabold text-white flex items-center gap-1.5"
        >
          <Radio className="w-3.5 h-3.5" />
          <span>Go Live</span>
        </button>

        <div className="flex items-center gap-5">
          {(['Following', 'Popular'] as const).map((tab) => {
            const active = categoryTab === tab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => setCategoryTab(tab)}
                className={`relative pb-1 text-[13px] transition-colors ${
                  active ? 'font-bold text-white' : 'font-semibold text-zinc-400 hover:text-white'
                }`}
              >
                {tab}
                {active && (
                  <span className="absolute left-1/2 -translate-x-1/2 -bottom-0.5 w-8 h-[2.5px] rounded-full bg-[#FF2436] shadow-[0_0_8px_#FF2436]" />
                )}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setShowRoleModal(true)}
            title="Role & Permissions Mode"
            className="px-2 py-1 rounded-full bg-white/10 border border-[#F5B82E]/40 text-[9px] font-bold text-[#FFE07D]"
          >
            {sessionRole}
          </button>
          <button
            type="button"
            onClick={() => onNavigate('discover')}
            aria-label="Search Live Creators"
            className="w-8 h-8 flex items-center justify-center text-zinc-200 hover:text-white"
          >
            <Search className="w-4 h-4" />
          </button>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto px-3.5 py-3 space-y-3 no-scrollbar">
        {/* Featured VidMate LIVE Video Broadcast Hero */}
        <button
          type="button"
          onClick={() => void handleWatchStream(VIDEO_LIVE_STREAMS[0])}
          className="w-full relative h-28 rounded-2xl overflow-hidden border border-[#ff3a4a]/60 shadow-[0_0_24px_rgba(229,9,20,0.3)] flex items-center justify-center text-left"
        >
          <SilkBackdrop variant="banner" />
          <div className="relative z-10 flex items-center justify-between w-full px-4">
            <div className="scale-[0.68] -ml-4">
              <VidMateLogo size="sm" showLiveBadge />
            </div>
            <div className="text-right">
              <div className="text-xs font-extrabold text-[#FFE07D]">
                Live Video Streams
              </div>
              <div className="text-[10px] text-zinc-200 mt-0.5">
                Tap any stream to watch
              </div>
            </div>
          </div>
        </button>

        {/* 2-Column Video Live Stream Feed (Zero Room cards/seats) */}
        <div className="grid grid-cols-2 gap-2.5">
          {visibleStreams.map((stream) => (
            <button
              key={stream.id}
              type="button"
              onClick={() => void handleWatchStream(stream)}
              className="relative aspect-[3/3.8] rounded-2xl overflow-hidden border border-[#ff3a4a]/50 shadow-[0_0_16px_rgba(229,9,20,0.2)] group text-left"
            >
              <img
                src={stream.thumbnail}
                alt={stream.hostName}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
              />
              <div className="absolute inset-0 bg-gradient-to-b from-black/50 via-transparent to-black/90" />

              <div className="absolute top-2 left-2 right-2 flex items-center justify-between gap-1">
                <span className="px-1.5 py-0.5 rounded bg-[#E50914] text-[9px] font-extrabold text-white tracking-wider">
                  LIVE VIDEO
                </span>
                <span className="px-1.5 py-0.5 rounded-full bg-black/65 text-[10px] font-semibold text-white flex items-center gap-1 font-mono-num">
                  <Flame className="w-2.5 h-2.5 text-[#FF3847]" />
                  {stream.viewers}
                </span>
              </div>

              <div className="absolute bottom-2 left-2 right-2 space-y-0.5">
                <div className="text-[10px] font-semibold text-pink-200 truncate">
                  {stream.title}
                </div>
                <div className="flex items-center gap-1.5">
                  <img
                    src={stream.avatar}
                    alt={stream.hostName}
                    referrerPolicy="no-referrer"
                    className="w-5 h-5 rounded-full object-cover border border-[#F5B82E]"
                  />
                  <span className="text-xs font-bold text-white truncate">
                    {stream.hostName}
                  </span>
                  <VerifiedBadge className="w-3 h-3 shrink-0" />
                </div>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Role & Permissions Selector Modal for testing VIEWER vs HOST vs CO_HOST vs MODERATOR vs GUEST */}
      {showRoleModal && (
        <div className="absolute inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full vm-card-gold rounded-3xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-display font-bold text-[#FFE07D] flex items-center gap-1.5">
                <Shield className="w-4 h-4" /> Test Role Permissions
              </span>
              <button
                type="button"
                onClick={() => setShowRoleModal(false)}
                className="w-7 h-7 rounded-full bg-white/10 flex items-center justify-center text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-[11px] text-zinc-300">
              Select a role to launch a Video Live stream with server-enforced permissions:
            </p>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { role: 'VIEWER', desc: 'Clean Viewer UI only' },
                  { role: 'HOST', desc: 'Full 16 Host Controls' },
                  { role: 'CO_HOST', desc: 'Granted Host tools only' },
                  { role: 'MODERATOR', desc: 'Moderation tools only' },
                  { role: 'GUEST', desc: 'Cam/Mic after Host approval' },
                ] as { role: SystemRole; desc: string }[]
              ).map((item) => (
                <button
                  key={item.role}
                  type="button"
                  onClick={() => {
                    setShowRoleModal(false);
                    if (item.role === 'HOST') {
                      void handleStartBroadcast();
                    } else {
                      void handleWatchStream(VIDEO_LIVE_STREAMS[1], item.role);
                    }
                  }}
                  className="vm-card rounded-2xl p-2.5 text-left hover:brightness-125"
                >
                  <div className="text-xs font-extrabold text-white">{item.role}</div>
                  <div className="text-[10px] text-zinc-400">{item.desc}</div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

interface VideoLiveStageProps {
  stream: ExtendedLiveStream;
  isOwnBroadcast: boolean;
  user: UserProfile;
  coins: number;
  sessionRole: SystemRole;
  coHostGrants: CoHostGrants;
  guestApproved: boolean;
  onGuestApprovedChange: (approved: boolean) => void;
  onRoleChange: (
    role: SystemRole,
    grants?: CoHostGrants,
    guestApproved?: boolean
  ) => Promise<void>;
  onExit: () => void;
  onSpendCoins: (gift: GiftItem, count?: number) => boolean;
  onNavigate: (screen: ScreenId) => void;
}

const VideoLiveStage: React.FC<VideoLiveStageProps> = ({
  stream,
  isOwnBroadcast,
  user,
  coins,
  sessionRole,
  coHostGrants,
  guestApproved,
  onGuestApprovedChange,
  onRoleChange,
  onExit,
  onSpendCoins,
  onNavigate,
}) => {
  // Effective permission flags — Host tools strictly invisible for VIEWER!
  const isHost = sessionRole === 'HOST' && (isOwnBroadcast || stream.hostId === user.id);
  const isCoHost = sessionRole === 'CO_HOST';
  const isModerator = sessionRole === 'MODERATOR';
  const isApprovedGuest = sessionRole === 'GUEST' && guestApproved;

  const canControlCamera = isHost;
  const canControlMic = isHost || (isCoHost && coHostGrants.canManageMics);
  const canSwitchCamera = isHost;
  const canUseBeautyAndEffects = isHost;
  const canUseVoiceChanger = isHost;
  const canEndOrStartLive = isHost;
  const canManageTitleCover = isHost || (isCoHost && coHostGrants.canEditTitle);
  const canManageGuests = isHost || (isCoHost && coHostGrants.canManageGuests);
  const canModerateViewers =
    isHost || isModerator || (isCoHost && coHostGrants.canModerateChat);
  const canViewLiveStats = isHost;

  // Broadcast & Media States
  const [liveActive, setLiveActive] = useState(true);
  const [liveTitle, setLiveTitle] = useState(stream.title);
  const [coverTheme, setCoverTheme] = useState<(typeof COVER_THEMES)[number]>('Crimson Studio');
  const [cameraOn, setCameraOn] = useState(true);
  const [micOn, setMicOn] = useState(true);
  const [cameraFront, setCameraFront] = useState(true);
  const [guestCamOn, setGuestCamOn] = useState(true);
  const [guestMicOn, setGuestMicOn] = useState(true);

  // Beauty, Video Effects, Voice Changer
  const [beautyFilter, setBeautyFilter] = useState<(typeof BEAUTY_FILTERS)[number]['id']>('Natural');
  const [beautyLevel, setBeautyLevel] = useState(75);
  const [videoEffect, setVideoEffect] = useState<(typeof VIDEO_EFFECTS)[number]>('None');
  const [voicePreset, setVoicePreset] = useState<(typeof VOICE_CHANGER_PRESETS)[number]>('Original');
  const [voicePitch, setVoicePitch] = useState(50);
  const [voiceEffectLevel, setVoiceEffectLevel] = useState(65);

  // Viewer Interaction States
  const [following, setFollowing] = useState(false);
  const [viewerCount, setViewerCount] = useState(12840);
  const [likesCount, setLikesCount] = useState(256800);
  const [floatingHearts, setFloatingHearts] = useState<{ id: number; x: number; y: number }[]>([]);
  const lastTapRef = useRef<number>(0);
  const [requestedToJoin, setRequestedToJoin] = useState(false);
  const [hostBlockedByViewer, setHostBlockedByViewer] = useState(false);

  // Live Comments & Gift Animations
  const [comments, setComments] = useState([
    { id: 'c1', user: 'Zain', text: 'Amazing stream! 🔥', badge: '🦁' },
    { id: 'c2', user: 'Arslan', text: 'So good ❤️', badge: '🔥' },
    { id: 'c3', user: 'Ayesha', text: 'Royal vibes ✨', badge: '💜' },
  ]);
  const [commentDraft, setCommentDraft] = useState('');
  const [giftBanner, setGiftBanner] = useState<
    { id: number; sender: string; giftName: string; qty: number; art: GiftItem['art'] }[]
  >([{ id: 1, sender: 'Ali_Raj', giftName: 'Galaxy', qty: 1, art: 'wings' }]);
  const [fullScreenGift, setFullScreenGift] = useState<{
    gift: GiftItem;
    sender: string;
    qty: number;
    key: number;
  } | null>(null);

  // Host Guest & Viewer Management Lists
  const [guestRequests, setGuestRequests] = useState([
    { id: 'u-ali', name: 'Ali_Raj', avatar: PORTRAITS.ali },
    { id: 'u-zain', name: 'Zain', avatar: PORTRAITS.zain },
  ]);
  const [activeGuests, setActiveGuests] = useState<
    { id: string; name: string; avatar: string; muted: boolean }[]
  >([]);
  const [viewerRoster, setViewerRoster] = useState([
    { id: 'v-1', name: 'Ali_Raj', avatar: PORTRAITS.ali, muted: false, blocked: false },
    { id: 'v-2', name: 'Zain', avatar: PORTRAITS.zain, muted: false, blocked: false },
    { id: 'v-3', name: 'Mehak 💕', avatar: PORTRAITS.mehak, muted: false, blocked: false },
  ]);

  // Live Statistics (Host only)
  const [liveSeconds, setLiveSeconds] = useState(42);
  const [giftsEarnedCoins, setGiftsEarnedCoins] = useState(14500);

  // Active Sheets
  const [activeSheet, setActiveSheet] = useState<
    | null
    | 'hostSettings'
    | 'beauty'
    | 'voice'
    | 'guests'
    | 'viewers'
    | 'stats'
    | 'gifts'
    | 'hostProfile'
    | 'reportBlock'
    | 'roleSwitcher'
  >(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    if (!isHost || !liveActive) return;
    const t = setInterval(() => setLiveSeconds((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [isHost, liveActive]);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2000);
  };

  const formatCompact = (n: number) =>
    n >= 1000 ? `${(n / 1000).toFixed(1)}K` : String(n);

  const runServerLiveAction = async (
    action: string,
    payload: Record<string, unknown> = {}
  ): Promise<boolean> => {
    const res = await dispatchLiveAction(stream.backendStreamId, action, payload);
    if (!res.ok) {
      notify(res.error || `Forbidden (${res.status})`);
      return false;
    }
    return true;
  };

  // Double-Tap to Like (Single tap NEVER triggers like)
  const handleVideoTap = (e: React.MouseEvent<HTMLDivElement>) => {
    const now = Date.now();
    const diff = now - lastTapRef.current;
    if (diff > 0 && diff < 280) {
      const rect = e.currentTarget.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const heartId = now;
      setLikesCount((c) => c + 1);
      setFloatingHearts((prev) => [...prev.slice(-6), { id: heartId, x, y }]);
      void dispatchLiveAction(stream.backendStreamId, 'like');
      setTimeout(() => {
        setFloatingHearts((prev) => prev.filter((h) => h.id !== heartId));
      }, 1100);
      lastTapRef.current = 0;
    } else {
      lastTapRef.current = now;
    }
  };

  const handleSendComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentDraft.trim()) return;
    setComments((prev) => [
      ...prev.slice(-8),
      { id: `c-${Date.now()}`, user: user.name, text: commentDraft.trim(), badge: '✨' },
    ]);
    setCommentDraft('');
    void dispatchLiveAction(stream.backendStreamId, 'comment');
  };

  const handleSendGift = (gift: GiftItem, qty = 1) => {
    const ok = onSpendCoins(gift, qty);
    if (!ok) {
      notify('Not enough coins — opening Wallet');
      setActiveSheet(null);
      setTimeout(() => onNavigate('wallet'), 700);
      return;
    }
    setGiftsEarnedCoins((c) => c + gift.price * qty);
    setGiftBanner((prev) => [
      ...prev.slice(-1),
      { id: Date.now(), sender: user.name, giftName: gift.name, qty, art: gift.art },
    ]);
    setFullScreenGift({ gift, sender: user.name, qty, key: Date.now() });
    setTimeout(() => setFullScreenGift(null), 2300);
    setActiveSheet(null);
    void dispatchLiveAction(stream.backendStreamId, 'gift', { giftId: gift.id });
  };

  const activeFilterCss =
    BEAUTY_FILTERS.find((f) => f.id === beautyFilter)?.css || BEAUTY_FILTERS[0].css;

  const durationFormatted = `${String(Math.floor(liveSeconds / 60)).padStart(
    2,
    '0'
  )}:${String(liveSeconds % 60).padStart(2, '0')}`;

  if (hostBlockedByViewer) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center bg-[#060204] p-6 text-center space-y-3">
        <Ban className="w-10 h-10 text-[#FF3847]" />
        <h3 className="text-sm font-bold text-white">Creator Blocked</h3>
        <p className="text-xs text-zinc-400">
          You will no longer see {stream.hostName}&apos;s live broadcasts.
        </p>
        <button
          type="button"
          onClick={onExit}
          className="px-5 py-2 rounded-full vm-gloss-red text-xs font-bold text-white"
        >
          Back to Live Feed
        </button>
      </div>
    );
  }

  return (
    <div className="relative flex-1 flex flex-col bg-black overflow-hidden select-none">
      {/* FULL-SCREEN LIVE VIDEO LAYER */}
      <div
        onClick={handleVideoTap}
        className="absolute inset-0 z-0 cursor-pointer overflow-hidden"
      >
        {cameraOn ? (
          <img
            src={stream.thumbnail}
            alt={stream.hostName}
            referrerPolicy="no-referrer"
            className={`w-full h-full object-cover transition-all duration-300 ${
              canUseBeautyAndEffects ? activeFilterCss : ''
            } ${!cameraFront ? 'scale-x-[-1]' : ''}`}
          />
        ) : (
          <div className="w-full h-full bg-[#090205] flex flex-col items-center justify-center gap-2">
            <VideoOff className="w-10 h-10 text-[#FF3847]" />
            <span className="text-xs font-semibold text-zinc-300">Camera Off</span>
          </div>
        )}

        {/* Cover Theme & Video Effects Tint */}
        <div
          className={`absolute inset-0 pointer-events-none ${
            videoEffect === 'Royal Crimson'
              ? 'bg-red-900/20'
              : videoEffect === 'Neon Pulse'
              ? 'bg-purple-800/20'
              : ''
          }`}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/75 via-transparent to-black/90 pointer-events-none" />

        {beautyFilter === 'Butterfly' && (
          <div className="absolute inset-0 pointer-events-none flex items-center justify-around opacity-65">
            <span className="text-3xl animate-pulse">🦋</span>
            <span className="text-2xl animate-bounce">🦋</span>
          </div>
        )}

        {floatingHearts.map((h) => (
          <div
            key={h.id}
            style={{ left: h.x - 20, top: h.y - 20 }}
            className="absolute z-30 pointer-events-none animate-vm-float-gift"
          >
            <Heart className="w-10 h-10 fill-[#FF2436] text-[#FF8593] drop-shadow-[0_0_16px_#FF2436]" />
          </div>
        ))}
      </div>

      {/* TOP HEADER (Viewer sees Host Profile + Follow + Viewer Count + Close; Host sees live status too) */}
      <header className="relative z-20 px-3 pt-2.5 space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          {/* Host Profile Pill — clickable to View Host Profile */}
          <div className="flex items-center gap-1.5 pl-1 pr-1.5 py-1 rounded-full bg-black/60 border border-white/20 backdrop-blur-sm min-w-0">
            <button
              type="button"
              onClick={() => setActiveSheet('hostProfile')}
              className="flex items-center gap-1.5 min-w-0 text-left"
            >
              <img
                src={stream.avatar}
                alt={stream.hostName}
                referrerPolicy="no-referrer"
                className="w-8 h-8 rounded-full object-cover border border-[#F5B82E]"
              />
              <div className="min-w-0 pr-1">
                <div className="flex items-center gap-1">
                  <span className="text-[11px] font-bold text-white truncate max-w-[78px]">
                    {stream.hostName}
                  </span>
                  <VerifiedBadge className="w-3 h-3" />
                </div>
                <div className="text-[9px] text-zinc-300 font-mono-num">
                  ❤️ {formatCompact(likesCount)}
                </div>
              </div>
            </button>

            {!isHost && (
              <button
                type="button"
                onClick={async () => {
                  await runServerLiveAction('follow');
                  setFollowing(!following);
                }}
                className={`px-2.5 py-1 rounded-full text-[10px] font-bold whitespace-nowrap ${
                  following ? 'vm-gloss-dark-btn text-white' : 'vm-gloss-red text-white'
                }`}
              >
                {following ? 'Following' : '+ Follow'}
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <div className="px-2.5 py-1 rounded-full bg-black/60 border border-white/15 flex items-center gap-1 text-[10px] font-bold text-white font-mono-num">
              <Users className="w-3 h-3 text-zinc-300" />
              <span>{formatCompact(viewerCount)}</span>
            </div>
            <button
              type="button"
              onClick={() => setActiveSheet('roleSwitcher')}
              className="px-2 py-1 rounded-full bg-black/65 border border-[#F5B82E]/50 text-[9px] font-bold text-[#FFE07D]"
            >
              {sessionRole}
            </button>
            <button
              type="button"
              onClick={onExit}
              aria-label="Exit Live Stream"
              className="w-7 h-7 rounded-full bg-black/60 border border-white/20 flex items-center justify-center text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Stream Title + Live Status */}
        <div className="flex items-center justify-between gap-2">
          <span className="px-2.5 py-0.5 rounded-full bg-black/55 border border-[#F5B82E]/40 text-[10px] font-bold text-[#FFE07D] truncate max-w-[230px]">
            {liveActive ? liveTitle : 'Broadcast Ended'}
          </span>
          {isHost && (
            <span className="px-2 py-0.5 rounded-full bg-[#E50914] text-[9px] font-extrabold text-white font-mono-num">
              LIVE · {durationFormatted}
            </span>
          )}
        </div>
      </header>

      {/* ACTIVE GUEST VIDEO SLOTS (if Host approved guests) */}
      {(activeGuests.length > 0 || isApprovedGuest) && (
        <div className="relative z-20 self-start ml-3 mt-2 flex flex-col gap-1.5">
          {isApprovedGuest && (
            <div className="w-20 h-24 rounded-xl overflow-hidden border border-emerald-400 bg-black/80 relative">
              {guestCamOn ? (
                <img
                  src={user.avatar}
                  alt={user.name}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-[9px] text-zinc-400">
                  Cam Off
                </div>
              )}
              <div className="absolute inset-x-0 bottom-0 bg-black/75 px-1 py-0.5 flex items-center justify-between">
                <span className="text-[8px] font-bold text-emerald-300 truncate">
                  Guest: You
                </span>
                {!guestMicOn && <MicOff className="w-2.5 h-2.5 text-red-400" />}
              </div>
            </div>
          )}
          {activeGuests.map((g) => (
            <div
              key={g.id}
              className="w-16 h-20 rounded-xl overflow-hidden border border-[#F5B82E]/70 bg-black/70 relative"
            >
              <img
                src={g.avatar}
                alt={g.name}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-x-0 bottom-0 bg-black/75 px-1 py-0.5 flex items-center justify-between">
                <span className="text-[8px] font-bold text-white truncate">{g.name}</span>
                {g.muted && <MicOff className="w-2.5 h-2.5 text-red-400" />}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* RIGHT VERTICAL RAIL — Strictly Separated by Role */}
      <div className="absolute right-2.5 top-28 z-20 flex flex-col items-center gap-2.5">
        {/* Host-Only Quick Camera Flip & Statistics */}
        {canSwitchCamera && (
          <button
            type="button"
            aria-label="Switch Front Back Camera"
            onClick={() => {
              setCameraFront(!cameraFront);
              notify(cameraFront ? 'Back camera active' : 'Front camera active');
            }}
            className="w-9 h-9 rounded-full bg-black/60 border border-white/25 flex items-center justify-center text-white"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        )}

        {canViewLiveStats && (
          <button
            type="button"
            aria-label="Live Statistics"
            onClick={() => setActiveSheet('stats')}
            className="w-9 h-9 rounded-full bg-black/60 border border-[#F5B82E]/60 flex items-center justify-center text-[#FFE07D]"
          >
            <BarChart3 className="w-4 h-4" />
          </button>
        )}

        {/* Approved Guest Personal Mic/Camera Controls ONLY */}
        {isApprovedGuest && (
          <>
            <button
              type="button"
              aria-label="Guest Mic"
              onClick={async () => {
                const ok = await runServerLiveAction('guest_mic');
                if (ok) setGuestMicOn(!guestMicOn);
              }}
              className={`w-9 h-9 rounded-full border flex items-center justify-center ${
                guestMicOn ? 'vm-gloss-red border-white/40 text-white' : 'bg-zinc-900 border-red-500 text-red-400'
              }`}
            >
              {guestMicOn ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
            </button>
            <button
              type="button"
              aria-label="Guest Camera"
              onClick={async () => {
                const ok = await runServerLiveAction('guest_camera');
                if (ok) setGuestCamOn(!guestCamOn);
              }}
              className={`w-9 h-9 rounded-full border flex items-center justify-center ${
                guestCamOn ? 'vm-gloss-red border-white/40 text-white' : 'bg-zinc-900 border-red-500 text-red-400'
              }`}
            >
              {guestCamOn ? <VideoIcon className="w-4 h-4" /> : <VideoOff className="w-4 h-4" />}
            </button>
          </>
        )}

        {/* Viewer-allowed Likes indicator & Share Live */}
        <div className="flex flex-col items-center">
          <Heart className="w-7 h-7 fill-[#FF2436] text-[#FF8593] drop-shadow-[0_0_12px_#FF2436]" />
          <span className="text-[10px] font-extrabold text-white font-mono-num">
            {formatCompact(likesCount)}
          </span>
        </div>

        <button
          type="button"
          aria-label="Share Live"
          onClick={async () => {
            await runServerLiveAction('share');
            notify('Live stream link copied!');
          }}
          className="flex flex-col items-center"
        >
          <Share2 className="w-6 h-6 text-white drop-shadow" />
          <span className="text-[10px] font-extrabold text-white font-mono-num">Share</span>
        </button>

        {/* Viewer-Only Report & Block button (and Host Profile button) */}
        {!isHost && (
          <button
            type="button"
            aria-label="Report or Block"
            onClick={() => setActiveSheet('reportBlock')}
            className="w-8 h-8 rounded-full bg-black/60 border border-white/25 flex items-center justify-center text-zinc-200"
          >
            <Flag className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* GIFT BANNER + LIVE COMMENTS */}
      <div className="relative z-20 mt-auto px-3 space-y-1.5">
        {giftBanner.map((gb) => (
          <div
            key={gb.id}
            className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-gradient-to-r from-[#4b081b]/90 via-[#2a052e]/85 to-transparent border border-[#F5B82E]/50"
          >
            <img
              src={PORTRAITS.ali}
              alt={gb.sender}
              referrerPolicy="no-referrer"
              className="w-5 h-5 rounded-full object-cover"
            />
            <span className="text-[10px] text-white">
              <strong>{gb.sender}</strong> sent{' '}
              <span className="text-[#FFE07D] font-bold">{gb.giftName}</span>
            </span>
            <GiftArtwork id={gb.art} className="w-5 h-5" />
            <span className="font-display font-black italic text-xs text-[#FFE07D]">
              x{gb.qty}
            </span>
          </div>
        ))}

        <div className="max-h-24 overflow-y-auto space-y-1 pr-14 no-scrollbar">
          {comments.map((c) => (
            <div key={c.id} className="text-[11px] leading-snug drop-shadow">
              <span className="mr-1">{c.badge}</span>
              <span className="font-bold text-[#93C5FD]">{c.user} : </span>
              <span className="text-white">{c.text}</span>
            </div>
          ))}
        </div>
      </div>

      {/* COMMENT & INTERACTION BAR */}
      <form
        onSubmit={handleSendComment}
        className="relative z-20 px-3 pt-2 pb-2 flex items-center gap-1.5"
      >
        <div className="flex-1 relative">
          <input
            type="text"
            value={commentDraft}
            onChange={(e) => setCommentDraft(e.target.value)}
            placeholder="Say something nice..."
            className="w-full h-9 rounded-full vm-input pl-3.5 pr-8 text-xs text-white placeholder:text-zinc-400"
          />
          <button
            type="button"
            aria-label="Send Quick Reaction"
            onClick={() =>
              setComments((prev) => [
                ...prev.slice(-8),
                { id: `em-${Date.now()}`, user: user.name, text: '❤️❤️🔥', badge: '😍' },
              ])
            }
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-300"
          >
            <Smile className="w-4 h-4" />
          </button>
        </div>

        {/* Viewer Send Gift Button */}
        <button
          type="button"
          aria-label="Send Gifts"
          onClick={() => setActiveSheet('gifts')}
          className="w-9 h-9 rounded-full vm-gloss-red flex items-center justify-center text-white shrink-0"
        >
          <Gift className="w-4 h-4" />
        </button>

        {/* Viewer Request to Join Live Button (Only for Viewer/unapproved Guest) */}
        {!isHost && !isApprovedGuest && (
          <button
            type="button"
            onClick={async () => {
              const ok = await runServerLiveAction('request_guest');
              if (ok) {
                setRequestedToJoin(true);
                notify('Request to Join Live sent to Host!');
              }
            }}
            className={`px-3 h-9 rounded-full text-[10px] font-extrabold shrink-0 ${
              requestedToJoin ? 'vm-gloss-dark-btn text-[#FFE07D]' : 'vm-gloss-gold'
            }`}
          >
            {requestedToJoin ? 'Requested' : '+ Join Live'}
          </button>
        )}

        {/* Moderator-Only Quick Panel Button (NO Camera/Mic/Beauty/Voice/EndLive) */}
        {(isModerator || (isCoHost && !isHost)) && (
          <button
            type="button"
            onClick={() => setActiveSheet('viewers')}
            className="px-3 h-9 rounded-full vm-gloss-dark-btn text-[10px] font-bold text-[#FFE07D] shrink-0"
          >
            Moderate
          </button>
        )}
      </form>

      {/* ================================================================= */}
      {/* HOST CONTROL BAR — RENDERED ONLY FOR HOST (OR GRANTED CO-HOST TOOLS) */}
      {/* ZERO OF THESE CONTROLS EXIST IN THE VIEWER DOM                    */}
      {/* ================================================================= */}
      {(isHost || isCoHost) && (
        <div className="relative z-20 px-2 py-2 bg-black/85 border-t border-[#ff3a4a]/40 flex items-center justify-around gap-1">
          {canManageTitleCover && (
            <button
              type="button"
              onClick={() => setActiveSheet('hostSettings')}
              className="flex flex-col items-center gap-0.5"
            >
              <div className="w-8 h-8 rounded-full bg-[#1a050b] border border-[#F5B82E]/50 flex items-center justify-center text-[#FFE07D]">
                <Crown className="w-3.5 h-3.5" />
              </div>
              <span className="text-[9px] text-zinc-200">Settings</span>
            </button>
          )}

          {canManageGuests && (
            <button
              type="button"
              onClick={() => setActiveSheet('guests')}
              className="flex flex-col items-center gap-0.5"
            >
              <div className="w-8 h-8 rounded-full bg-[#1a050b] border border-[#ff3a4a]/45 flex items-center justify-center text-white">
                <UserPlus className="w-3.5 h-3.5" />
              </div>
              <span className="text-[9px] text-zinc-200">Guests</span>
            </button>
          )}

          {canModerateViewers && (
            <button
              type="button"
              onClick={() => setActiveSheet('viewers')}
              className="flex flex-col items-center gap-0.5"
            >
              <div className="w-8 h-8 rounded-full bg-[#1a050b] border border-[#ff3a4a]/45 flex items-center justify-center text-white">
                <Users className="w-3.5 h-3.5" />
              </div>
              <span className="text-[9px] text-zinc-200">Viewers</span>
            </button>
          )}

          {canControlMic && (
            <button
              type="button"
              onClick={async () => {
                const ok = await runServerLiveAction('toggle_mic');
                if (ok) setMicOn(!micOn);
              }}
              className="flex flex-col items-center gap-0.5"
            >
              <div
                className={`w-8 h-8 rounded-full border flex items-center justify-center ${
                  micOn
                    ? 'bg-[#1a050b] border-[#ff3a4a]/45 text-white'
                    : 'vm-gloss-red border-[#FFE07D] text-white'
                }`}
              >
                {micOn ? <Mic className="w-3.5 h-3.5" /> : <MicOff className="w-3.5 h-3.5" />}
              </div>
              <span className="text-[9px] text-zinc-200">Mic</span>
            </button>
          )}

          {canControlCamera && (
            <button
              type="button"
              onClick={async () => {
                const ok = await runServerLiveAction('toggle_camera');
                if (ok) setCameraOn(!cameraOn);
              }}
              className="flex flex-col items-center gap-0.5"
            >
              <div
                className={`w-8 h-8 rounded-full border flex items-center justify-center ${
                  cameraOn
                    ? 'bg-[#1a050b] border-[#ff3a4a]/45 text-white'
                    : 'vm-gloss-red border-[#FFE07D] text-white'
                }`}
              >
                {cameraOn ? (
                  <VideoIcon className="w-3.5 h-3.5" />
                ) : (
                  <VideoOff className="w-3.5 h-3.5" />
                )}
              </div>
              <span className="text-[9px] text-zinc-200">Camera</span>
            </button>
          )}

          {canUseBeautyAndEffects && (
            <button
              type="button"
              onClick={() => setActiveSheet('beauty')}
              className="flex flex-col items-center gap-0.5"
            >
              <div className="w-8 h-8 rounded-full bg-[#1a050b] border border-[#ff3a4a]/45 flex items-center justify-center text-white">
                <Sparkles className="w-3.5 h-3.5" />
              </div>
              <span className="text-[9px] text-zinc-200">Beauty</span>
            </button>
          )}

          {canUseVoiceChanger && (
            <button
              type="button"
              onClick={() => setActiveSheet('voice')}
              className="flex flex-col items-center gap-0.5"
            >
              <div className="w-8 h-8 rounded-full bg-[#1a050b] border border-[#ff3a4a]/45 flex items-center justify-center text-white">
                <AudioWaveform className="w-3.5 h-3.5" />
              </div>
              <span className="text-[9px] text-zinc-200">Voice</span>
            </button>
          )}

          {canEndOrStartLive && (
            <button
              type="button"
              onClick={async () => {
                const ok = await runServerLiveAction(liveActive ? 'end_live' : 'start_own_live');
                if (ok) {
                  setLiveActive(!liveActive);
                  notify(liveActive ? 'Broadcast Ended' : 'Broadcast Started');
                }
              }}
              className="flex flex-col items-center gap-0.5"
            >
              <div className="w-8 h-8 rounded-full vm-gloss-red border border-[#FFE07D]/60 flex items-center justify-center text-white">
                <Radio className="w-3.5 h-3.5" />
              </div>
              <span className="text-[9px] text-[#FFE07D] font-bold">
                {liveActive ? 'End' : 'Start'}
              </span>
            </button>
          )}
        </div>
      )}

      {/* FULL-SCREEN GIFT ANIMATION */}
      {fullScreenGift && (
        <div
          key={fullScreenGift.key}
          className="absolute inset-0 z-40 pointer-events-none flex flex-col items-center justify-center bg-black/35 backdrop-blur-[1px]"
        >
          <div className="animate-vm-float-gift flex flex-col items-center">
            <GiftArtwork
              id={fullScreenGift.gift.art}
              className="w-36 h-36 drop-shadow-[0_0_32px_rgba(245,184,46,0.9)]"
            />
            <div className="mt-2 px-5 py-1.5 rounded-full vm-gloss-gold text-sm font-black shadow-2xl">
              {fullScreenGift.sender} sent {fullScreenGift.gift.name} x{fullScreenGift.qty}!
            </div>
          </div>
        </div>
      )}

      {/* VIEWER: HOST PROFILE MODAL */}
      {activeSheet === 'hostProfile' && (
        <div className="absolute inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-5">
          <div className="w-full vm-card-gold rounded-3xl p-4 space-y-3 text-center relative">
            <button
              type="button"
              onClick={() => setActiveSheet(null)}
              className="absolute right-3 top-3 w-7 h-7 rounded-full bg-white/10 flex items-center justify-center text-white"
            >
              <X className="w-4 h-4" />
            </button>
            <img
              src={stream.avatar}
              alt={stream.hostName}
              referrerPolicy="no-referrer"
              className="w-16 h-16 rounded-full object-cover mx-auto border-2 border-[#F5B82E]"
            />
            <div className="flex items-center justify-center gap-1">
              <span className="text-sm font-bold text-white">{stream.hostName}</span>
              <VerifiedBadge className="w-3.5 h-3.5" />
            </div>
            <div className="text-[11px] text-[#FFE07D] font-mono-num">
              Lv.{stream.level} · VIP {stream.vipLevel} · {stream.followersDisplay} Followers
            </div>
            <p className="text-xs text-zinc-300">{stream.bio}</p>
            {!isHost && (
              <button
                type="button"
                onClick={async () => {
                  await runServerLiveAction('follow');
                  setFollowing(!following);
                }}
                className="w-full h-10 rounded-full vm-gloss-red text-xs font-bold text-white"
              >
                {following ? 'Following Host ✓' : '+ Follow Host'}
              </button>
            )}
          </div>
        </div>
      )}

      {/* VIEWER: SEND GIFTS SHEET */}
      {activeSheet === 'gifts' && (
        <div className="absolute inset-0 z-50 bg-black/75 backdrop-blur-sm flex flex-col justify-end">
          <div className="rounded-t-3xl bg-[#110409] border-t border-[#ff3a4a]/60 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-white inline-flex items-center gap-2">
                Send Gift · <CoinIcon className="w-3.5 h-3.5" /> {coins.toLocaleString()}
              </span>
              <button
                type="button"
                onClick={() => setActiveSheet(null)}
                className="w-7 h-7 rounded-full bg-white/10 flex items-center justify-center text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-4 gap-2">
              {STORE_GIFTS.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => handleSendGift(g, 1)}
                  className="vm-card rounded-xl p-2 flex flex-col items-center gap-1 hover:brightness-125"
                >
                  <GiftArtwork id={g.art} className="w-9 h-9" />
                  <span className="text-[10px] font-semibold text-white truncate w-full text-center">
                    {g.name}
                  </span>
                  <span className="text-[9px] font-bold text-[#F5B82E] font-mono-num">
                    {g.price}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* VIEWER: REPORT AND BLOCK SHEET */}
      {activeSheet === 'reportBlock' && !isHost && (
        <div className="absolute inset-0 z-50 bg-black/75 backdrop-blur-sm flex flex-col justify-end">
          <div className="rounded-t-3xl bg-[#110409] border-t border-[#ff3a4a]/60 p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-white">Safety & Options</span>
              <button
                type="button"
                onClick={() => setActiveSheet(null)}
                className="w-7 h-7 rounded-full bg-white/10 flex items-center justify-center text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <button
              type="button"
              onClick={async () => {
                await runServerLiveAction('report');
                setActiveSheet(null);
                notify('Livestream report submitted');
              }}
              className="w-full h-10 rounded-xl vm-card text-xs font-bold text-amber-300 flex items-center justify-center gap-2"
            >
              <Flag className="w-4 h-4" /> Report Livestream
            </button>
            <button
              type="button"
              onClick={async () => {
                await runServerLiveAction('block_host');
                setActiveSheet(null);
                setHostBlockedByViewer(true);
              }}
              className="w-full h-10 rounded-xl bg-red-950/70 border border-red-500/40 text-xs font-bold text-red-200 flex items-center justify-center gap-2"
            >
              <Ban className="w-4 h-4" /> Block Host
            </button>
          </div>
        </div>
      )}

      {/* HOST-ONLY: LIVE TITLE & COVER SETTINGS */}
      {activeSheet === 'hostSettings' && canManageTitleCover && (
        <div className="absolute inset-0 z-50 bg-black/75 backdrop-blur-sm flex flex-col justify-end">
          <div className="rounded-t-3xl bg-[#110409] border-t border-[#ff3a4a]/60 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-[#FFE07D]">
                Live Title & Cover Settings
              </span>
              <button
                type="button"
                onClick={() => setActiveSheet(null)}
                className="w-7 h-7 rounded-full bg-white/10 flex items-center justify-center text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              type="text"
              value={liveTitle}
              onChange={(e) => setLiveTitle(e.target.value)}
              placeholder="Live Broadcast Title..."
              className="w-full h-9 rounded-xl vm-input px-3 text-xs text-white"
            />
            <div className="grid grid-cols-3 gap-1.5">
              {COVER_THEMES.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setCoverTheme(t)}
                  className={`py-1.5 rounded-xl text-[10px] font-bold ${
                    coverTheme === t ? 'vm-gloss-gold' : 'vm-gloss-dark-btn text-zinc-300'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={async () => {
                const ok = await runServerLiveAction('update_title', { title: liveTitle });
                if (ok) {
                  setActiveSheet(null);
                  notify('Live title & cover updated');
                }
              }}
              className="w-full h-10 rounded-full vm-gloss-red text-xs font-bold text-white"
            >
              Save Broadcast Settings
            </button>
          </div>
        </div>
      )}

      {/* HOST-ONLY: BEAUTY FILTERS & VIDEO EFFECTS */}
      {activeSheet === 'beauty' && canUseBeautyAndEffects && (
        <div className="absolute inset-0 z-50 bg-black/70 flex flex-col justify-end">
          <div className="rounded-t-3xl bg-[#110409] border-t border-[#ff3a4a]/60 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-white inline-flex items-center gap-1.5">
                <Wand2 className="w-4 h-4 text-[#FFE07D]" /> Beauty Filters & Video Effects
              </span>
              <button
                type="button"
                onClick={() => setActiveSheet(null)}
                className="w-7 h-7 rounded-full bg-white/10 flex items-center justify-center text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
              {BEAUTY_FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setBeautyFilter(f.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap ${
                    beautyFilter === f.id ? 'vm-gloss-red text-white' : 'vm-gloss-dark-btn text-zinc-300'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[11px] text-zinc-400">Smooth</span>
              <input
                type="range"
                min={0}
                max={100}
                value={beautyLevel}
                onChange={(e) => setBeautyLevel(Number(e.target.value))}
                className="flex-1 accent-[#E50914]"
              />
              <span className="text-xs font-mono-num text-white">{beautyLevel}%</span>
            </div>
            <div className="text-[11px] font-bold text-zinc-300">Video Effects</div>
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {VIDEO_EFFECTS.map((ef) => (
                <button
                  key={ef}
                  type="button"
                  onClick={() => setVideoEffect(ef)}
                  className={`px-3 py-1.5 rounded-xl text-[10px] font-bold whitespace-nowrap ${
                    videoEffect === ef ? 'vm-gloss-gold' : 'vm-gloss-dark-btn text-zinc-300'
                  }`}
                >
                  {ef}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* HOST-ONLY: VOICE CHANGER */}
      {activeSheet === 'voice' && canUseVoiceChanger && (
        <div className="absolute inset-0 z-50 bg-black/70 flex flex-col justify-end">
          <div className="rounded-t-3xl bg-[#110409] border-t border-[#ff3a4a]/60 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-white">Voice Changer</span>
              <button
                type="button"
                onClick={() => setActiveSheet(null)}
                className="w-7 h-7 rounded-full bg-white/10 flex items-center justify-center text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {VOICE_CHANGER_PRESETS.map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => {
                    setVoicePreset(v);
                    notify(`Voice: ${v}`);
                  }}
                  className={`py-2 rounded-xl text-[11px] font-bold ${
                    voicePreset === v ? 'vm-gloss-gold' : 'vm-gloss-dark-btn text-zinc-200'
                  }`}
                >
                  {v}
                </button>
              ))}
            </div>
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-zinc-400 w-14">Pitch</span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={voicePitch}
                  onChange={(e) => setVoicePitch(Number(e.target.value))}
                  className="flex-1 accent-[#F5B82E]"
                />
                <span className="text-xs font-mono-num text-white w-8">{voicePitch}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-zinc-400 w-14">Effect</span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={voiceEffectLevel}
                  onChange={(e) => setVoiceEffectLevel(Number(e.target.value))}
                  className="flex-1 accent-[#E50914]"
                />
                <span className="text-xs font-mono-num text-white w-8">{voiceEffectLevel}%</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* HOST / GRANTED CO-HOST: INVITE & ACCEPT/REJECT GUEST REQUESTS */}
      {activeSheet === 'guests' && canManageGuests && (
        <div className="absolute inset-0 z-50 bg-black/75 backdrop-blur-sm flex flex-col justify-end">
          <div className="rounded-t-3xl bg-[#110409] border-t border-[#ff3a4a]/60 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-white">Invite & Guest Requests</span>
              <button
                type="button"
                onClick={() => setActiveSheet(null)}
                className="w-7 h-7 rounded-full bg-white/10 flex items-center justify-center text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={async () => {
                const ok = await runServerLiveAction('accept_guest', {
                  targetUserId: 'inv-mehak',
                  targetUsername: 'Mehak 💕',
                });
                if (ok) {
                  setActiveGuests((prev) => [
                    ...prev,
                    { id: 'inv-mehak', name: 'Mehak 💕', avatar: PORTRAITS.mehak, muted: false },
                  ]);
                  notify('Invited Mehak 💕 onto live stream');
                }
              }}
              className="w-full h-9 rounded-full vm-gloss-red text-xs font-bold text-white inline-flex items-center justify-center gap-1.5"
            >
              <UserPlus className="w-3.5 h-3.5" /> Invite Guest to Broadcast
            </button>

            <div className="space-y-1.5">
              <div className="text-[11px] font-bold text-[#FFE07D]">
                Guest Requests ({guestRequests.length})
              </div>
              {guestRequests.map((gr) => (
                <div key={gr.id} className="vm-card rounded-xl p-2 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <img
                      src={gr.avatar}
                      alt={gr.name}
                      referrerPolicy="no-referrer"
                      className="w-7 h-7 rounded-full object-cover"
                    />
                    <span className="text-xs font-bold text-white">{gr.name}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={async () => {
                        const ok = await runServerLiveAction('accept_guest', {
                          targetUserId: gr.id,
                          targetUsername: gr.name,
                        });
                        if (ok) {
                          setActiveGuests((prev) => [
                            ...prev,
                            { id: gr.id, name: gr.name, avatar: gr.avatar, muted: false },
                          ]);
                          setGuestRequests((prev) => prev.filter((x) => x.id !== gr.id));
                        }
                      }}
                      className="px-2.5 py-1 rounded-full bg-emerald-600 text-[10px] font-bold text-white"
                    >
                      Accept
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        const ok = await runServerLiveAction('reject_guest', {
                          targetUserId: gr.id,
                        });
                        if (ok) {
                          setGuestRequests((prev) => prev.filter((x) => x.id !== gr.id));
                        }
                      }}
                      className="px-2.5 py-1 rounded-full bg-zinc-700 text-[10px] font-bold text-white"
                    >
                      Reject
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* HOST / MODERATOR: VIEWER MANAGEMENT (MUTE / BLOCK / REMOVE VIEWER) */}
      {activeSheet === 'viewers' && canModerateViewers && (
        <div className="absolute inset-0 z-50 bg-black/75 backdrop-blur-sm flex flex-col justify-end">
          <div className="rounded-t-3xl bg-[#110409] border-t border-[#ff3a4a]/60 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-white">
                Viewer Management ({viewerRoster.length})
              </span>
              <button
                type="button"
                onClick={() => setActiveSheet(null)}
                className="w-7 h-7 rounded-full bg-white/10 flex items-center justify-center text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2">
              {viewerRoster.map((v) => (
                <div key={v.id} className="vm-card rounded-xl p-2 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <img
                      src={v.avatar}
                      alt={v.name}
                      referrerPolicy="no-referrer"
                      className="w-8 h-8 rounded-full object-cover"
                    />
                    <span className="text-xs font-bold text-white truncate">{v.name}</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={async () => {
                        const ok = await runServerLiveAction('mute_viewer', { targetUserId: v.id });
                        if (ok) {
                          setViewerRoster((prev) =>
                            prev.map((x) => (x.id === v.id ? { ...x, muted: !x.muted } : x))
                          );
                          notify(`Muted ${v.name}`);
                        }
                      }}
                      className="px-2 py-1 rounded-lg bg-zinc-800 text-[10px] font-bold text-white inline-flex items-center gap-1"
                    >
                      <VolumeX className="w-3 h-3" /> {v.muted ? 'Muted' : 'Mute'}
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        const ok = await runServerLiveAction('block_viewer', { targetUserId: v.id });
                        if (ok) {
                          setViewerRoster((prev) => prev.filter((x) => x.id !== v.id));
                          notify(`Blocked ${v.name}`);
                        }
                      }}
                      className="px-2 py-1 rounded-lg bg-red-900/75 text-[10px] font-bold text-red-200 inline-flex items-center gap-1"
                    >
                      <Ban className="w-3 h-3" /> Block
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        const ok = await runServerLiveAction('remove_viewer', { targetUserId: v.id });
                        if (ok) {
                          setViewerRoster((prev) => prev.filter((x) => x.id !== v.id));
                          setViewerCount((c) => Math.max(0, c - 1));
                          notify(`Removed ${v.name}`);
                        }
                      }}
                      className="px-2 py-1 rounded-lg bg-amber-900/75 text-[10px] font-bold text-amber-200 inline-flex items-center gap-1"
                    >
                      <UserMinus className="w-3 h-3" /> Remove
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* HOST-ONLY: LIVE STATISTICS */}
      {activeSheet === 'stats' && canViewLiveStats && (
        <div className="absolute inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-5">
          <div className="w-full vm-card-gold rounded-3xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-[#FFE07D] inline-flex items-center gap-1.5">
                <BarChart3 className="w-4 h-4" /> Live Statistics
              </span>
              <button
                type="button"
                onClick={() => setActiveSheet(null)}
                className="w-7 h-7 rounded-full bg-white/10 flex items-center justify-center text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {[
                { label: 'Duration', val: durationFormatted },
                { label: 'Peak Viewers', val: formatCompact(viewerCount) },
                { label: 'Total Likes', val: formatCompact(likesCount) },
                { label: 'Gifts Earned', val: `${giftsEarnedCoins.toLocaleString()} Coins` },
              ].map((st) => (
                <div key={st.label} className="vm-card rounded-2xl p-3 text-center">
                  <div className="text-[10px] text-zinc-400">{st.label}</div>
                  <div className="text-sm font-black text-white font-mono-num mt-0.5">
                    {st.val}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ROLE SWITCHER & GRANULAR PERMISSION VERIFICATION MODAL */}
      {activeSheet === 'roleSwitcher' && (
        <div className="absolute inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full vm-card rounded-3xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-white flex items-center gap-1.5">
                <Sliders className="w-4 h-4 text-[#F5B82E]" /> Active Role & Permissions
              </span>
              <button
                type="button"
                onClick={() => setActiveSheet(null)}
                className="w-7 h-7 rounded-full bg-white/10 flex items-center justify-center text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(['VIEWER', 'HOST', 'CO_HOST', 'MODERATOR', 'GUEST'] as SystemRole[]).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => void onRoleChange(r)}
                  className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${
                    sessionRole === r ? 'vm-gloss-red text-white' : 'vm-gloss-dark-btn text-zinc-300'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>

            {sessionRole === 'CO_HOST' && (
              <div className="space-y-1.5 pt-1 border-t border-white/10">
                <div className="text-[10px] font-bold text-[#FFE07D]">
                  Host Grants for Co-Host:
                </div>
                {(
                  [
                    { key: 'canManageMics', label: 'Manage Mics' },
                    { key: 'canManageGuests', label: 'Accept/Reject Guests' },
                    { key: 'canModerateChat', label: 'Mute/Remove Viewers' },
                    { key: 'canEditTitle', label: 'Edit Live Title' },
                  ] as { key: keyof CoHostGrants; label: string }[]
                ).map((g) => (
                  <button
                    key={g.key}
                    type="button"
                    onClick={() => {
                      const next = { ...coHostGrants, [g.key]: !coHostGrants[g.key] };
                      void onRoleChange('CO_HOST', next);
                    }}
                    className="w-full flex items-center justify-between px-3 py-1.5 rounded-xl bg-black/50 text-xs text-white"
                  >
                    <span>{g.label}</span>
                    {coHostGrants[g.key] ? (
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <X className="w-3.5 h-3.5 text-zinc-500" />
                    )}
                  </button>
                ))}
              </div>
            )}

            {sessionRole === 'GUEST' && (
              <div className="pt-1 border-t border-white/10 flex items-center justify-between">
                <span className="text-xs text-zinc-200">Host Approved Guest:</span>
                <button
                  type="button"
                  onClick={() => {
                    const next = !guestApproved;
                    onGuestApprovedChange(next);
                    void onRoleChange('GUEST', undefined, next);
                  }}
                  className={`px-3 py-1 rounded-full text-[10px] font-bold ${
                    guestApproved ? 'bg-emerald-600 text-white' : 'bg-zinc-700 text-zinc-200'
                  }`}
                >
                  {guestApproved ? 'Approved (Cam/Mic ON)' : 'Pending Approval'}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {toast && (
        <div className="absolute top-24 left-1/2 -translate-x-1/2 z-50 px-4 py-1.5 rounded-full vm-gloss-gold text-xs font-extrabold shadow-lg whitespace-nowrap">
          {toast}
        </div>
      )}
    </div>
  );
};
